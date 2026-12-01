import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { findPublicUser } from '../services/users.js'
import { forbidden, unauthorized } from '../utils/httpError.js'

export const AUTH_COOKIE = 'dblab_token'

const cookieOptions = () => ({
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/',
})

export function issueToken(res, userId) {
    const token = jwt.sign({ sub: String(userId) }, env.jwt.secret, { expiresIn: env.jwt.expiresIn })
    const decoded = jwt.decode(token)
    res.cookie(AUTH_COOKIE, token, {
        ...cookieOptions(),
        maxAge: decoded.exp * 1000 - Date.now(),
    })
}

export function clearToken(res) {
    res.clearCookie(AUTH_COOKIE, cookieOptions())
}

/**
 * 쿠키의 JWT 를 검증하고 req.user 를 채웁니다.
 * 매 요청마다 DB 에서 다시 조회하므로 권한 변경·탈퇴가 즉시 반영됩니다.
 */
export async function authenticate(req, res, next) {
    req.user = null
    const token = req.cookies?.[AUTH_COOKIE]
    if (!token) return next()

    let payload
    try {
        payload = jwt.verify(token, env.jwt.secret)
    } catch {
        clearToken(res)
        return next()
    }

    req.user = await findPublicUser(Number(payload.sub))
    if (!req.user) clearToken(res)
    next()
}

export function requireAuth(req, res, next) {
    if (!req.user) return next(unauthorized())
    next()
}

export function requireAdmin(req, res, next) {
    if (!req.user) return next(unauthorized())
    if (req.user.role !== 'admin') return next(forbidden('관리자만 접근할 수 있습니다.'))
    next()
}

export const isAdmin = (user) => user?.role === 'admin'
