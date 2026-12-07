import { Router } from 'express'
import { pool, withTransaction } from '../config/db.js'
import { isAdmin, isMember, requireMember } from '../middleware/auth.js'
import { imageIdFromUrl, imageUrl, releaseImage } from '../services/images.js'
import { countColumns, removeTargetInteractions } from '../services/interactions.js'
import { badRequest, forbidden, notFound } from '../utils/httpError.js'
import * as v from '../utils/validate.js'

const router = Router()

export const MAX_PHOTOS = 30

// 원본(images.id) → 목록용 축소본 id
const THUMB_SQL = '(SELECT t.id FROM images t WHERE t.variant_of = g.image_id ORDER BY t.id LIMIT 1)'

/** 게시글 권한: 관리자는 모두, 랩원은 본인이 올린 글만 수정·삭제 */
function permissions(user, post) {
    const can = isAdmin(user) || (isMember(user) && post.authorId === user.id)
    return { canEdit: can, canDelete: can }
}

const toPhoto = (row) => ({
    id: row.photoId,
    url: imageUrl(row.imageId),
    thumbUrl: imageUrl(row.thumbId ?? row.imageId),
    width: row.width,
    height: row.height,
})

/**
 * 요청의 이미지 주소 목록을 검증해 images.id 배열로 바꿉니다.
 * - 갤러리 용도로 업로드한 원본이어야 하고
 * - 본인이 올린 이미지여야 하며(관리자 제외)
 * - 다른 갤러리 글에 이미 쓰인 이미지는 사용할 수 없습니다.
 */
async function parseImages(body, user, postId = 0) {
    const raw = Array.isArray(body.images) ? body.images : []
    if (!raw.length) throw badRequest('사진을 한 장 이상 올려주세요.')
    if (raw.length > MAX_PHOTOS) throw badRequest(`사진은 한 번에 ${MAX_PHOTOS}장까지 올릴 수 있습니다.`)

    const ids = raw.map((url) => {
        const id = imageIdFromUrl(url)
        if (!id) throw badRequest('사진 정보가 올바르지 않습니다. 다시 올려주세요.')
        return id
    })
    if (new Set(ids).size !== ids.length) throw badRequest('같은 사진이 중복되어 있습니다.')

    const [rows] = await pool.query(
        `SELECT i.id, i.uploader_id AS uploaderId, g.post_id AS usedBy
           FROM images i
           LEFT JOIN gallery_photos g ON g.image_id = i.id
          WHERE i.id IN (?) AND i.purpose = 'gallery' AND i.variant_of IS NULL`,
        [ids],
    )
    if (rows.length !== ids.length) throw badRequest('사진을 찾을 수 없습니다. 다시 올려주세요.')
    for (const r of rows) {
        if (r.usedBy && r.usedBy !== postId) throw badRequest('다른 게시글에 사용된 사진이 포함되어 있습니다.')
        if (!r.usedBy && !isAdmin(user) && r.uploaderId !== user.id) throw forbidden('본인이 올린 사진만 사용할 수 있습니다.')
    }
    return ids
}

async function insertPhotos(conn, postId, imageIds) {
    await conn.query('INSERT INTO gallery_photos (post_id, image_id, sort_order) VALUES ?', [
        imageIds.map((imageId, i) => [postId, imageId, i]),
    ])
}

async function loadPost(id) {
    const [[post]] = await pool.query(
        `SELECT p.id, p.title, p.view_count AS viewCount, p.created_at AS createdAt, p.updated_at AS updatedAt,
                p.author_id AS authorId, u.name AS authorName
           FROM gallery_posts p
           LEFT JOIN users u ON u.id = p.author_id
          WHERE p.id = ?`,
        [id],
    )
    if (!post) throw notFound('갤러리 게시글을 찾을 수 없습니다.')
    const [photos] = await pool.query(
        `SELECT g.id AS photoId, g.image_id AS imageId, ${THUMB_SQL} AS thumbId, i.width, i.height
           FROM gallery_photos g
           JOIN images i ON i.id = g.image_id
          WHERE g.post_id = ?
          ORDER BY g.sort_order, g.id`,
        [id],
    )
    return { ...post, photos: photos.map(toPhoto) }
}

/** 갤러리 목록 (대표 사진 + 사진 수). ?q=제목검색&page=1&limit=12 */
router.get('/', async (req, res) => {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 48)
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1)
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : ''
    const where = q ? 'WHERE p.title LIKE ?' : ''
    const params = q ? [`%${q.replace(/[\\%_]/g, '\\$&')}%`] : []

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM gallery_posts p ${where}`, params)
    const [posts] = await pool.query(
        `SELECT p.id, p.title, p.view_count AS viewCount, p.created_at AS createdAt, u.name AS authorName,
                (SELECT COUNT(*) FROM gallery_photos g WHERE g.post_id = p.id) AS photoCount,
                ${countColumns('gallery', 'p')}
           FROM gallery_posts p
           LEFT JOIN users u ON u.id = p.author_id
           ${where}
          ORDER BY p.created_at DESC, p.id DESC
          LIMIT ? OFFSET ?`,
        [...params, limit, (page - 1) * limit],
    )

    // 대표 사진 = 각 글의 첫 번째 사진
    const covers = {}
    if (posts.length) {
        const [rows] = await pool.query(
            `SELECT g.post_id AS postId, g.id AS photoId, g.image_id AS imageId, ${THUMB_SQL} AS thumbId, i.width, i.height
               FROM gallery_photos g
               JOIN images i ON i.id = g.image_id
              WHERE g.id IN (
                    SELECT (SELECT g2.id FROM gallery_photos g2 WHERE g2.post_id = p.id ORDER BY g2.sort_order, g2.id LIMIT 1)
                      FROM gallery_posts p WHERE p.id IN (?))`,
            [posts.map((p) => p.id)],
        )
        for (const r of rows) covers[r.postId] = toPhoto(r)
    }

    res.json({
        items: posts.map((p) => ({ ...p, cover: covers[p.id] ?? null })),
        total,
        page,
        totalPages: Math.max(Math.ceil(total / limit), 1),
    })
})

/** 갤러리 상세 (사진 전체). ?view=1 이면 조회수 증가 */
router.get('/:id', async (req, res) => {
    const id = v.id(req.params.id)
    if (req.query.view === '1') {
        await pool.query('UPDATE gallery_posts SET view_count = view_count + 1 WHERE id = ?', [id])
    }
    const post = await loadPost(id)
    res.json({ post: { ...post, ...permissions(req.user, post) } })
})

/** 갤러리 등록: 랩원 이상. { title, images: ['/api/images/12', ...] } (첫 번째가 대표 사진) */
router.post('/', requireMember, async (req, res) => {
    const title = v.requiredString(req.body?.title, '제목', { max: 200 })
    const imageIds = await parseImages(req.body ?? {}, req.user)

    const postId = await withTransaction(async (conn) => {
        const [result] = await conn.query('INSERT INTO gallery_posts SET ?', [{ title, author_id: req.user.id }])
        await insertPhotos(conn, result.insertId, imageIds)
        return result.insertId
    })
    res.status(201).json({ post: await loadPost(postId) })
})

/** 갤러리 수정: 본인 글(관리자는 모든 글). 사진 목록 전체를 새 순서로 교체합니다. */
router.put('/:id', requireMember, async (req, res) => {
    const existing = await loadPost(v.id(req.params.id))
    if (!permissions(req.user, existing).canEdit) throw forbidden('본인이 올린 글만 수정할 수 있습니다.')

    const title = v.requiredString(req.body?.title, '제목', { max: 200 })
    const imageIds = await parseImages(req.body ?? {}, req.user, existing.id)

    await withTransaction(async (conn) => {
        await conn.query('UPDATE gallery_posts SET title = ? WHERE id = ?', [title, existing.id])
        await conn.query('DELETE FROM gallery_photos WHERE post_id = ?', [existing.id])
        await insertPhotos(conn, existing.id, imageIds)
    })

    // 빠진 사진은 이미지 저장소에서도 정리
    const kept = new Set(imageIds.map(imageUrl))
    for (const p of existing.photos) if (!kept.has(p.url)) await releaseImage(p.url)

    res.json({ post: await loadPost(existing.id) })
})

router.delete('/:id', requireMember, async (req, res) => {
    const existing = await loadPost(v.id(req.params.id))
    if (!permissions(req.user, existing).canDelete) throw forbidden('본인이 올린 글만 삭제할 수 있습니다.')

    await withTransaction(async (conn) => {
        await conn.query('DELETE FROM gallery_posts WHERE id = ?', [existing.id])
        await removeTargetInteractions('gallery', existing.id, conn)
    })
    for (const p of existing.photos) await releaseImage(p.url)
    res.json({ ok: true })
})

export default router
