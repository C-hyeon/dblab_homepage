import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { pool } from '../config/db.js'
import { clearToken, requireAuth } from '../middleware/auth.js'
import { findPublicUser } from '../services/users.js'
import { fetchMember, PROJECT_SUMMARY_COLS } from '../services/members.js'
import { withCategories } from '../services/categories.js'
import { ACTIVITY_KINDS, listActivity } from '../services/interactions.js'
import { badRequest, unauthorized } from '../utils/httpError.js'
import * as v from '../utils/validate.js'

const router = Router()
router.use(requireAuth)

async function verifyPassword(userId, plain) {
    const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [userId])
    const ok = rows[0] && typeof plain === 'string' && (await bcrypt.compare(plain, rows[0].password_hash))
    if (!ok) throw unauthorized('현재 비밀번호가 올바르지 않습니다.')
}

/** 프로필: 계정 정보 + 연결된 멤버 정보 + 내가 작성했거나 참여한 프로젝트 */
router.get('/me/profile', async (req, res) => {
    const user = req.user
    const member = user.memberId ? await fetchMember(user.memberId) : null

    const [projects] = await pool.query(
        `SELECT ${PROJECT_SUMMARY_COLS}
           FROM projects p
          WHERE p.author_id = ?
             OR p.id IN (SELECT project_id FROM project_members WHERE member_id = ?)
          ORDER BY COALESCE(p.start_date, DATE(p.created_at)) DESC, p.id DESC`,
        [user.id, user.memberId ?? 0],
    )

    res.json({ user, member, projects: projects.map(withCategories) })
})

/** 내 활동: 스크랩한 글 / 좋아요 표시한 글 / 댓글 단 글 (최근 순) */
router.get('/me/activity', async (req, res) => {
    const lists = await Promise.all(ACTIVITY_KINDS.map((kind) => listActivity(kind, req.user.id)))
    res.json(Object.fromEntries(ACTIVITY_KINDS.map((kind, i) => [kind, lists[i]])))
})

/** 회원정보 수정 (이름) */
router.patch('/me', async (req, res) => {
    const name = v.requiredString(req.body?.name, '이름', { max: 50 })
    await pool.query('UPDATE users SET name = ? WHERE id = ?', [name, req.user.id])
    res.json({ user: await findPublicUser(req.user.id) })
})

router.patch('/me/password', async (req, res) => {
    await verifyPassword(req.user.id, req.body?.currentPassword)
    const next = v.password(req.body?.newPassword, '새 비밀번호')
    if (next === req.body.currentPassword) throw badRequest('새 비밀번호가 현재 비밀번호와 같습니다.')

    const hash = await bcrypt.hash(next, 12)
    await pool.query('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?', [hash, req.user.id])
    res.json({ user: await findPublicUser(req.user.id) })
})

/** 회원 탈퇴 — 멤버 프로필과 프로젝트는 남고, 계정 연결만 해제됩니다. */
router.delete('/me', async (req, res) => {
    await verifyPassword(req.user.id, req.body?.password)

    if (req.user.role === 'admin') {
        const [[{ cnt }]] = await pool.query("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'")
        if (cnt <= 1) throw badRequest('마지막 관리자 계정은 탈퇴할 수 없습니다.')
    }

    await pool.query('DELETE FROM users WHERE id = ?', [req.user.id])
    clearToken(res)
    res.json({ ok: true })
})

export default router
