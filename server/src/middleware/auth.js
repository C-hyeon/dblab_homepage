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

/** 현재 설정(JWT_EXPIRES_IN)의 토큰 유효 기간 (초). '1h' 같은 문자열을 jsonwebtoken 과 같은 방식으로 해석 */
let lifetime
const tokenLifetime = () => {
    if (lifetime === undefined) {
        const { iat, exp } = jwt.decode(jwt.sign({}, 'lifetime-probe', { expiresIn: env.jwt.expiresIn }))
        lifetime = exp - iat
    }
    return lifetime
}

/** 만료 시각(초 단위 exp)까지 남은 시간 (ms) */
export const remainingMs = (exp) => Math.max(0, exp * 1000 - Date.now())

/** 새 토큰을 쿠키로 발급하고, 만료까지 남은 시간(ms)을 돌려줍니다. */
export function issueToken(res, userId) {
    const token = jwt.sign({ sub: String(userId) }, env.jwt.secret, { expiresIn: env.jwt.expiresIn })
    const { exp } = jwt.decode(token)
    const expiresIn = remainingMs(exp)
    res.cookie(AUTH_COOKIE, token, { ...cookieOptions(), maxAge: expiresIn })
    return expiresIn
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
    req.tokenExp = null
    const token = req.cookies?.[AUTH_COOKIE]
    if (!token) return next()

    let payload
    try {
        payload = jwt.verify(token, env.jwt.secret)
    } catch {
        clearToken(res)
        return next()
    }
    // 유지 시간을 줄인 경우(예: 7일 → 1시간) 이전 설정으로 발급된 긴 토큰은 무효 처리 → 다시 로그인
    if (payload.exp - payload.iat > tokenLifetime()) {
        clearToken(res)
        return next()
    }

    req.user = await findPublicUser(Number(payload.sub))
    if (req.user) req.tokenExp = payload.exp
    else clearToken(res)
    next()
}

/**
 * 권한 (users.role)
 * - admin   : 모든 정보 생성·수정·삭제 (마스터 관리자)
 * - member  : 랩원·졸업생. 본인 멤버 정보, 본인 프로젝트·게시글만 생성·수정·삭제
 * - visitor : 방문자. 게시글은 읽기만 가능 (댓글·좋아요·스크랩과 자기 계정 정보 관리는 가능)
 */
export const ROLES = ['visitor', 'member', 'admin']

export const isAdmin = (user) => user?.role === 'admin'
/** 글·프로젝트를 쓸 수 있는 회원 (랩원 이상) */
export const isMember = (user) => user?.role === 'member' || user?.role === 'admin'

export function requireAuth(req, res, next) {
    if (!req.user) return next(unauthorized())
    next()
}

export function requireMember(req, res, next) {
    if (!req.user) return next(unauthorized())
    if (!isMember(req.user)) return next(forbidden('랩원만 이용할 수 있습니다. 관리자에게 랩원 권한을 요청하세요.'))
    next()
}

export function requireAdmin(req, res, next) {
    if (!req.user) return next(unauthorized())
    if (!isAdmin(req.user)) return next(forbidden('관리자만 접근할 수 있습니다.'))
    next()
}

// 기본 비밀번호를 바꾸기 전에는 비밀번호 변경·로그아웃 외의 쓰기 요청을 막습니다.
const PASSWORD_CHANGE_ALLOWED = new Set([
    '/api/users/me/password', '/api/auth/login', '/api/auth/logout', '/api/auth/signup', '/api/auth/refresh',
])

export function requirePasswordChanged(req, res, next) {
    if (
        req.user?.mustChangePassword
        && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)
        && !PASSWORD_CHANGE_ALLOWED.has(req.originalUrl.split('?')[0])
    ) {
        return next(forbidden('기본 비밀번호를 사용 중입니다. 비밀번호를 먼저 변경해주세요.'))
    }
    next()
}
