import { Router } from 'express'
import { pool } from '../config/db.js'
import { requireAdmin } from '../middleware/auth.js'
import { notFound } from '../utils/httpError.js'
import * as v from '../utils/validate.js'

const router = Router()

const LIST_COLS = `
    n.id, n.title, n.is_pinned AS isPinned, n.view_count AS viewCount,
    n.created_at AS createdAt, u.name AS authorName`

const toNotice = (row) => (row ? { ...row, isPinned: Boolean(row.isPinned) } : null)

function parseBody(body = {}) {
    return {
        title: v.requiredString(body.title, '제목', { max: 200 }),
        content: v.requiredString(body.content, '내용', { max: 100_000 }),
        is_pinned: body.isPinned ? 1 : 0,
    }
}

/** 공지 목록: 고정 글 → 최신순. ?q=검색어&page=1&limit=10 */
router.get('/', async (req, res) => {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 30)
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1)
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : ''

    const where = q ? 'WHERE n.title LIKE ? OR n.content LIKE ?' : ''
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`
    const params = q ? [like, like] : []

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM notices n ${where}`, params)
    const [rows] = await pool.query(
        `SELECT ${LIST_COLS}
           FROM notices n
           LEFT JOIN users u ON u.id = n.author_id
           ${where}
          ORDER BY n.is_pinned DESC, n.created_at DESC, n.id DESC
          LIMIT ? OFFSET ?`,
        [...params, limit, (page - 1) * limit],
    )

    res.json({
        items: rows.map(toNotice),
        total,
        page,
        totalPages: Math.max(Math.ceil(total / limit), 1),
    })
})

/** 공지 상세 + 이전/다음 글 (작성일 기준) */
router.get('/:id', async (req, res) => {
    const id = v.id(req.params.id)
    if (req.query.view === '1') {
        await pool.query('UPDATE notices SET view_count = view_count + 1 WHERE id = ?', [id])
    }
    const [rows] = await pool.query(
        `SELECT ${LIST_COLS}, n.content, n.updated_at AS updatedAt
           FROM notices n
           LEFT JOIN users u ON u.id = n.author_id
          WHERE n.id = ?`,
        [id],
    )
    const notice = toNotice(rows[0])
    if (!notice) throw notFound('공지사항을 찾을 수 없습니다.')

    const [[prev]] = await pool.query(
        `SELECT id, title FROM notices
          WHERE created_at < ? OR (created_at = ? AND id < ?)
          ORDER BY created_at DESC, id DESC LIMIT 1`,
        [notice.createdAt, notice.createdAt, id],
    )
    const [[next]] = await pool.query(
        `SELECT id, title FROM notices
          WHERE created_at > ? OR (created_at = ? AND id > ?)
          ORDER BY created_at ASC, id ASC LIMIT 1`,
        [notice.createdAt, notice.createdAt, id],
    )

    res.json({ notice, prev: prev ?? null, next: next ?? null })
})

router.post('/', requireAdmin, async (req, res) => {
    const fields = parseBody(req.body)
    const [result] = await pool.query('INSERT INTO notices SET ?', [{ ...fields, author_id: req.user.id }])
    res.status(201).json({ notice: { id: result.insertId } })
})

router.put('/:id', requireAdmin, async (req, res) => {
    const id = v.id(req.params.id)
    const [result] = await pool.query('UPDATE notices SET ? WHERE id = ?', [parseBody(req.body), id])
    if (!result.affectedRows) throw notFound('공지사항을 찾을 수 없습니다.')
    res.json({ notice: { id } })
})

router.delete('/:id', requireAdmin, async (req, res) => {
    const [result] = await pool.query('DELETE FROM notices WHERE id = ?', [v.id(req.params.id)])
    if (!result.affectedRows) throw notFound('공지사항을 찾을 수 없습니다.')
    res.json({ ok: true })
})

export default router
