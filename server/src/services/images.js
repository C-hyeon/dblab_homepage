import sharp from 'sharp'
import { pool, withTransaction } from '../config/db.js'
import { badRequest } from '../utils/httpError.js'

/**
 * 업로드 용도별 변환 규칙. 모두 webp 로 변환하며, 원본의 EXIF(촬영 위치 등)는 제거됩니다.
 * - profile:   400×400 정사각형 (화면에서 사용자가 정사각형으로 잘라 보내므로 크기만 줄어듦.
 *              정사각형이 아닌 이미지가 오면 가운데 기준으로 자름)
 * - thumbnail: 가로·세로 최대 1280px 안으로 비율 유지 축소 (작은 이미지는 확대하지 않음)
 * - gallery:   원본은 최대 1920px(크게 보기용) + 목록·그리드용 축소본(최대 720px)을 함께 저장
 */
const inside = (size) => ({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
const PRESETS = {
    profile: { resize: { width: 400, height: 400, fit: 'cover', position: 'centre' }, quality: 82 },
    thumbnail: { resize: inside(1280), quality: 80 },
    gallery: { resize: inside(1920), quality: 82, variant: { resize: inside(720), quality: 78 } },
}
export const IMAGE_PURPOSES = Object.keys(PRESETS)

const URL_RE = /^\/api\/images\/(\d+)$/

export const imageUrl = (id) => `/api/images/${id}`

/** '/api/images/12' → 12 (DB 이미지 주소가 아니면 null) */
export function imageIdFromUrl(url) {
    const m = typeof url === 'string' ? URL_RE.exec(url) : null
    return m ? Number(m[1]) : null
}

/** 원본 이미지를 용도에 맞게 줄이고 webp 로 변환합니다. */
async function processImage(buffer, { resize, quality }) {
    try {
        const { data, info } = await sharp(buffer, { limitInputPixels: 50_000_000 })   // 압축 폭탄 방지
            .rotate()                       // EXIF 방향대로 회전 (휴대폰 사진이 눕는 문제 방지)
            .resize(resize)
            .webp({ quality })
            .toBuffer({ resolveWithObject: true })
        return { data, width: info.width, height: info.height }
    } catch {
        throw badRequest('이미지를 처리할 수 없습니다. 손상되지 않은 이미지 파일인지 확인해주세요.')
    }
}

async function insertImage(conn, { purpose, uploaderId, variantOf = null, image }) {
    const [result] = await conn.query(
        `INSERT INTO images (uploader_id, purpose, variant_of, mime, width, height, size, data)
         VALUES (?, ?, ?, 'image/webp', ?, ?, ?, ?)`,
        [uploaderId ?? null, purpose, variantOf, image.width, image.height, image.data.length, image.data],
    )
    return result.insertId
}

/**
 * 업로드 이미지를 변환해 DB 에 저장하고 접근 주소를 돌려줍니다.
 * 갤러리는 축소본도 함께 저장해 thumbUrl 로 돌려줍니다.
 */
export async function saveImage({ buffer, purpose, uploaderId }) {
    const preset = PRESETS[purpose]
    const [image, variant] = await Promise.all([
        processImage(buffer, preset),
        preset.variant ? processImage(buffer, preset.variant) : null,
    ])
    const ids = await withTransaction(async (conn) => {
        const id = await insertImage(conn, { purpose, uploaderId, image })
        const variantId = variant ? await insertImage(conn, { purpose, uploaderId, variantOf: id, image: variant }) : null
        return { id, variantId }
    })
    return {
        url: imageUrl(ids.id),
        ...(ids.variantId && { thumbUrl: imageUrl(ids.variantId) }),
        width: image.width,
        height: image.height,
        size: image.data.length,
    }
}

// 이미지가 아직 멤버 사진 / 프로젝트 대표 이미지 / 갤러리 사진으로 쓰이고 있는지
// (축소본은 원본에 딸려 있으므로 원본만 검사합니다 — 원본을 지우면 축소본도 함께 삭제)
const REFERENCED_SQL = `
    EXISTS (SELECT 1 FROM members  m WHERE m.photo     = CONCAT('/api/images/', i.id))
 OR EXISTS (SELECT 1 FROM projects p WHERE p.thumbnail = CONCAT('/api/images/', i.id))
 OR EXISTS (SELECT 1 FROM gallery_photos g WHERE g.image_id = i.id)`

/**
 * 사진을 바꾸거나 멤버·프로젝트를 지운 뒤, 이전 이미지가 더 이상 쓰이지 않으면 삭제합니다.
 * 정리 실패가 본 요청을 실패시키지 않도록 오류는 로그만 남깁니다.
 */
export async function releaseImage(url) {
    const id = imageIdFromUrl(url)
    if (!id) return
    try {
        await pool.query(`DELETE i FROM images i WHERE i.id = ? AND i.variant_of IS NULL AND NOT (${REFERENCED_SQL})`, [id])
    } catch (err) {
        console.error('[images] 이전 이미지 정리 실패:', err.message)
    }
}

/** 업로드만 하고 저장하지 않은(취소한) 이미지를 하루 뒤 정리합니다. */
export async function sweepOrphanImages() {
    const [result] = await pool.query(
        `DELETE i FROM images i
          WHERE i.variant_of IS NULL AND i.created_at < NOW() - INTERVAL 1 DAY AND NOT (${REFERENCED_SQL})`,
    )
    return result.affectedRows
}
