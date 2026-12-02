import { Router } from 'express'
import { pool } from '../config/db.js'
import { requireAdmin, ROLES } from '../middleware/auth.js'
import { findPublicUser } from '../services/users.js'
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

export default router
