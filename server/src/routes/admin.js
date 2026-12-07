import { Router } from 'express'
import { pool } from '../config/db.js'
import { requireAdmin, ROLES } from '../middleware/auth.js'
import { findPublicUser } from '../services/users.js'
import { TARGET_JOIN_SQL, TARGET_TITLE_SQL, TARGET_TYPES } from '../services/interactions.js'
import { badRequest, notFound } from '../utils/httpError.js'
import * as v from '../utils/validate.js'

const router = Router()
router.use(requireAdmin)

/** 전체 회원 목록 (연결된 멤버 포함) */
router.get('/users', async (req, res) => {
    const [users] = await pool.query(
        `SELECT u.id, u.email, u.name, u.role, u.must_change_password AS mustChangePassword, u.created_at AS createdAt,
                m.id AS memberId, m.name AS memberName
           FROM users u
           LEFT JOIN members m ON m.user_id = u.id
          ORDER BY u.id`,
    )
    res.json({ users: users.map((u) => ({ ...u, mustChangePassword: Boolean(u.mustChangePassword) })) })
})

/** 권한 변경 (visitor | member | admin) */
router.patch('/users/:id/role', async (req, res) => {
    const id = v.id(req.params.id)
    const role = v.oneOf(req.body?.role, ROLES, '권한')
    if (id === req.user.id && role !== 'admin') {
        throw badRequest('자기 자신의 관리자 권한은 해제할 수 없습니다.')
    }

    const [result] = await pool.query('UPDATE users SET role = ? WHERE id = ?', [role, id])
    if (!result.affectedRows) throw notFound('회원을 찾을 수 없습니다.')
    res.json({ user: await findPublicUser(id) })
})

/** 회원 삭제 (멤버 프로필·프로젝트는 유지, 연결만 해제) */
router.delete('/users/:id', async (req, res) => {
    const id = v.id(req.params.id)
    if (id === req.user.id) throw badRequest('자기 자신은 삭제할 수 없습니다.')

    const [result] = await pool.query('DELETE FROM users WHERE id = ?', [id])
    if (!result.affectedRows) throw notFound('회원을 찾을 수 없습니다.')
    res.json({ ok: true })
})

/**
 * 전체 댓글 (최신순, 삭제된 댓글 제외). 삭제는 DELETE /api/comments/:id
 * ?type=notice|project|gallery&q=내용·작성자 검색&page=1&limit=20
 */
router.get('/comments', async (req, res) => {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50)
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1)
    const where = ['s.is_deleted = 0']
    const params = []
    if (req.query.type) {
        where.push('s.target_type = ?')
        params.push(v.oneOf(req.query.type, TARGET_TYPES, '게시판'))
    }
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : ''
    if (q) {
        const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`
        where.push('(s.content LIKE ? OR u.name LIKE ?)')
        params.push(like, like)
    }
    const whereSql = `WHERE ${where.join(' AND ')}`

    const [[{ total }]] = await pool.query(
        `SELECT COUNT(*) AS total FROM comments s LEFT JOIN users u ON u.id = s.author_id ${whereSql}`,
        params,
    )
    const [items] = await pool.query(
        `SELECT s.id, s.parent_id AS parentId, s.content, s.created_at AS createdAt, s.edited_at AS editedAt,
                s.target_type AS targetType, s.target_id AS targetId, ${TARGET_TITLE_SQL} AS targetTitle,
                s.author_id AS authorId, u.name AS authorName, u.email AS authorEmail
           FROM comments s
           LEFT JOIN users u ON u.id = s.author_id
           ${TARGET_JOIN_SQL}
           ${whereSql}
          ORDER BY s.created_at DESC, s.id DESC
          LIMIT ? OFFSET ?`,
        [...params, limit, (page - 1) * limit],
    )
    res.json({ items, total, page, totalPages: Math.max(Math.ceil(total / limit), 1) })
})

export default router
