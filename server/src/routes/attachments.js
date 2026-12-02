import fs from 'node:fs/promises'
import { Router } from 'express'
import { pool } from '../config/db.js'
import { isAdmin, requireMember } from '../middleware/auth.js'
import { attachmentUpload } from '../middleware/upload.js'
import { cleanFileName, removeFiles, storedPath } from '../services/attachments.js'
import { badRequest, notFound } from '../utils/httpError.js'
import * as v from '../utils/validate.js'

const router = Router()

/**
 * 첨부파일 업로드 (multipart/form-data, 필드명 file) — 랩원 이상
 * 파일은 폴더에 저장하고 정보만 DB 에 기록합니다. 프로젝트를 저장할 때 attachmentIds 로 연결됩니다.
 * → 201 { attachment: { id, name, mime, size } }
 */
router.post('/', requireMember, attachmentUpload, async (req, res) => {
    if (!req.file) throw badRequest('업로드할 파일을 선택해주세요.')
    const { filename: storedName, originalname, mimetype, size } = req.file
    const name = cleanFileName(originalname)
    const mime = (mimetype || 'application/octet-stream').slice(0, 100)

    try {
        const [result] = await pool.query(
            'INSERT INTO attachments (uploader_id, original_name, stored_name, mime, size) VALUES (?, ?, ?, ?, ?)',
            [req.user.id, name, storedName, mime, size],
        )
        res.status(201).json({ attachment: { id: result.insertId, name, mime, size } })
    } catch (err) {
        await removeFiles([storedName])
        throw err
    }
})

/**
 * 첨부파일 다운로드: 프로젝트에 연결된 파일은 누구나, 아직 저장 전(임시) 파일은 올린 본인·관리자만.
 * 브라우저가 파일을 열지 않고 항상 내려받도록 Content-Disposition: attachment 로 보냅니다.
 */
router.get('/:id/download', async (req, res) => {
    const [rows] = await pool.query(
        `SELECT id, project_id AS projectId, uploader_id AS uploaderId, original_name AS name, stored_name AS storedName
           FROM attachments WHERE id = ?`,
        [v.id(req.params.id)],
    )
    const file = rows[0]
    const visible = file && (file.projectId || isAdmin(req.user) || (req.user && file.uploaderId === req.user.id))
    const filePath = visible ? storedPath(file.storedName) : null
    if (!filePath) throw notFound('첨부파일을 찾을 수 없습니다.')

    try {
        await fs.access(filePath)
    } catch {
        throw notFound('서버에서 파일을 찾을 수 없습니다. 관리자에게 문의해주세요.')
    }

    if (file.projectId) {
        await pool.query('UPDATE attachments SET download_count = download_count + 1 WHERE id = ?', [file.id])
    }

    await new Promise((resolve, reject) => {
        res.download(filePath, file.name, {
            headers: {
                'Content-Type': 'application/octet-stream',
                'X-Content-Type-Options': 'nosniff',
                'Cache-Control': 'private, no-cache',
            },
        }, (err) => (err && !res.headersSent ? reject(err) : resolve()))
    })
})

export default router
