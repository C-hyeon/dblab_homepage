import { Router } from 'express'
import bcrypt from 'bcryptjs'
import rateLimit from 'express-rate-limit'
import { pool, withTransaction } from '../config/db.js'
import { clearToken, issueToken, remainingMs, requireAuth } from '../middleware/auth.js'
import { findPublicUser } from '../services/users.js'
import { conflict, unauthorized } from '../utils/httpError.js'
import * as v from '../utils/validate.js'

const router = Router()

// 무차별 대입 방지: 15분에 IP 당 20회
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
})

// 존재하지 않는 계정이어도 비교 시간을 비슷하게 맞추기 위한 더미 해시
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10)

/** 회원가입 — 같은 이메일의 멤버 프로필이 있으면 자동으로 연결합니다. */
router.post('/signup', authLimiter, async (req, res) => {
    const email = v.email(req.body?.email)
    const name = v.requiredString(req.body?.name, '이름', { max: 50 })
    const password = v.password(req.body?.password)

    const [exists] = await pool.query('SELECT id FROM users WHERE email = ?', [email])
    if (exists.length) throw conflict('이미 가입된 이메일입니다.')

    const hash = await bcrypt.hash(password, 12)
    const userId = await withTransaction(async (conn) => {
        const [result] = await conn.query(
            'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
            [email, hash, name],
        )
        await conn.query(
            'UPDATE members SET user_id = ? WHERE user_id IS NULL AND email = ? ORDER BY id LIMIT 1',
            [result.insertId, email],
        )
        return result.insertId
    })

    const expiresIn = issueToken(res, userId)
    res.status(201).json({ user: await findPublicUser(userId), expiresIn })
})

router.post('/login', authLimiter, async (req, res) => {
    const email = v.email(req.body?.email)
    const password = typeof req.body?.password === 'string' ? req.body.password : ''

    const [rows] = await pool.query('SELECT id, password_hash FROM users WHERE email = ?', [email])
    const row = rows[0]
    const ok = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH)
    if (!row || !ok) throw unauthorized('이메일 또는 비밀번호가 올바르지 않습니다.')

    const expiresIn = issueToken(res, row.id)
    res.json({ user: await findPublicUser(row.id), expiresIn })
})

router.post('/logout', (req, res) => {
    clearToken(res)
    res.json({ ok: true })
})

/**
 * 로그인 시간 연장: 만료 전에 호출하면 지금부터 다시 JWT_EXPIRES_IN(기본 1시간) 동안 유지됩니다.
 * 이미 만료된 토큰은 authenticate 에서 걸러지므로 401 → 다시 로그인해야 합니다.
 */
router.post('/refresh', requireAuth, (req, res) => {
    const expiresIn = issueToken(res, req.user.id)
    res.json({ user: req.user, expiresIn })
})

/** 현재 로그인한 회원 (비로그인이면 user: null). expiresIn: 로그인 만료까지 남은 시간(ms) */
router.get('/me', (req, res) => {
    res.json({ user: req.user, expiresIn: req.user ? remainingMs(req.tokenExp) : null })
})

export default router
