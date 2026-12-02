import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { env } from '../config/env.js'
import { pool } from '../config/db.js'

/**
 * 첨부파일: 파일은 서버 폴더(env.attachmentDir)에, 파일 정보는 DB attachments 테이블에 저장합니다.
 * - 저장 파일명은 확장자 없는 UUID → 원래 이름의 경로 조작(../) 이나 같은 이름 덮어쓰기가 불가능
 * - 다운로드는 정적 폴더가 아닌 API 로만 내려주며, 항상 '다운로드'(attachment)로 처리합니다.
 */
export const ATTACHMENT_DIR = env.attachmentDir
export const MAX_ATTACHMENT_MB = 50
export const MAX_ATTACHMENTS = 10

// 허용 확장자 (실행 파일·스크립트·HTML 등은 제외)
export const ATTACHMENT_EXTS = new Set([
    'pdf', 'hwp', 'hwpx', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'csv', 'txt', 'md',
    'zip', '7z', 'tar', 'gz',
    'jpg', 'jpeg', 'png', 'gif', 'webp',
    'ipynb', 'sql', 'json',
])

const STORED_RE = /^[0-9a-f-]{36}$/

export const extOf = (name) => path.extname(name).slice(1).toLowerCase()
export const newStoredName = () => crypto.randomUUID()

/** 저장 파일의 실제 경로 (DB 값이 UUID 형식이 아니면 null) */
export function storedPath(storedName) {
    return STORED_RE.test(storedName) ? path.join(ATTACHMENT_DIR, storedName) : null
}

export async function ensureAttachmentDir() {
    await fs.mkdir(ATTACHMENT_DIR, { recursive: true })
}

/** 화면·다운로드에 쓸 원래 파일명 정리: 경로·제어 문자 제거, 255자 제한 (확장자는 유지) */
export function cleanFileName(name) {
    const base = path.basename(String(name ?? '').replaceAll('\\', '/'))
        .replace(/[\p{Cc}]/gu, '')      // 제어 문자 제거
        .normalize('NFC')       // macOS 에서 올린 한글 파일명(자모 분리)도 정상 표시
        .trim()
    if (!base) return 'file'
    if (base.length <= 255) return base
    const ext = path.extname(base).slice(0, 20)
    return base.slice(0, 255 - ext.length) + ext
}

/** 파일 삭제 (이미 없으면 무시). 정리 실패가 요청을 실패시키지 않도록 로그만 남깁니다. */
export async function removeFiles(storedNames) {
    await Promise.all(storedNames.map(async (name) => {
        const file = storedPath(name)
        if (!file) return
        try {
            await fs.unlink(file)
        } catch (err) {
            if (err.code !== 'ENOENT') console.error('[attachments] 파일 삭제 실패:', name, err.message)
        }
    }))
}

export const ATTACHMENT_COLS = `
    a.id, a.original_name AS name, a.mime, a.size, a.download_count AS downloadCount, a.created_at AS createdAt`

export async function listProjectAttachments(projectId, db = pool) {
    const [rows] = await db.query(
        `SELECT ${ATTACHMENT_COLS} FROM attachments a WHERE a.project_id = ? ORDER BY a.sort_order, a.id`,
        [projectId],
    )
    return rows
}

/**
 * 정리 작업 (서버 시작 시 + 주기적으로)
 *  1. 업로드만 하고 프로젝트에 저장하지 않은 임시 첨부파일(하루 경과) → DB 행 + 파일 삭제
 *  2. 폴더에 남아 있지만 DB 에 없는 파일(업로드 중단, DB 에서 직접 지운 프로젝트 등, 하루 경과) → 삭제
 */
export async function sweepOrphanAttachments() {
    const [pending] = await pool.query(
        'SELECT id, stored_name AS storedName FROM attachments WHERE project_id IS NULL AND created_at < NOW() - INTERVAL 1 DAY',
    )
    if (pending.length) {
        await pool.query('DELETE FROM attachments WHERE id IN (?) AND project_id IS NULL', [pending.map((r) => r.id)])
        await removeFiles(pending.map((r) => r.storedName))
    }

    let files = []
    try {
        files = await fs.readdir(ATTACHMENT_DIR)
    } catch (err) {
        if (err.code !== 'ENOENT') throw err
    }
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000
    let strays = 0
    for (let i = 0; i < files.length; i += 500) {
        const chunk = files.slice(i, i + 500).filter((f) => STORED_RE.test(f))
        if (!chunk.length) continue
        const [rows] = await pool.query('SELECT stored_name AS s FROM attachments WHERE stored_name IN (?)', [chunk])
        const known = new Set(rows.map((r) => r.s))
        for (const name of chunk) {
            if (known.has(name)) continue
            const stat = await fs.stat(path.join(ATTACHMENT_DIR, name)).catch(() => null)
            if (stat && stat.mtimeMs < dayAgo) {
                await removeFiles([name])
                strays += 1
            }
        }
    }
    return pending.length + strays
}
