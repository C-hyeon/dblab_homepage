import { badRequest } from './httpError.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** 필수 문자열. 앞뒤 공백 제거 후 길이를 검사합니다. */
export function requiredString(value, label, { max = 255 } = {}) {
    if (typeof value !== 'string' || !value.trim()) {
        throw badRequest(`${label}을(를) 입력해주세요.`)
    }
    const v = value.trim()
    if (v.length > max) throw badRequest(`${label}은(는) ${max}자 이하로 입력해주세요.`)
    return v
}

/** 선택 문자열. 빈 값이면 null 을 반환합니다. */
export function optionalString(value, label, { max = 255 } = {}) {
    if (value === undefined || value === null) return null
    if (typeof value !== 'string') throw badRequest(`${label} 형식이 올바르지 않습니다.`)
    const v = value.trim()
    if (!v) return null
    if (v.length > max) throw badRequest(`${label}은(는) ${max}자 이하로 입력해주세요.`)
    return v
}

export function email(value, { required = true } = {}) {
    const v = required ? requiredString(value, '이메일') : optionalString(value, '이메일')
    if (v === null) return null
    if (!EMAIL_RE.test(v)) throw badRequest('이메일 형식이 올바르지 않습니다.')
    return v.toLowerCase()
}

export function password(value, label = '비밀번호') {
    if (typeof value !== 'string' || value.length < 8 || value.length > 72) {
        throw badRequest(`${label}는 8자 이상 72자 이하로 입력해주세요.`)
    }
    if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
        throw badRequest(`${label}는 영문과 숫자를 모두 포함해야 합니다.`)
    }
    return value
}

/** http(s) 링크만 허용합니다. (javascript: 등 차단) */
export function httpUrl(value, label) {
    const v = optionalString(value, label, { max: 500 })
    if (v === null) return null
    try {
        const u = new URL(v)
        if (u.protocol === 'http:' || u.protocol === 'https:') return u.toString()
    } catch { /* 아래에서 처리 */ }
    throw badRequest(`${label}은(는) http:// 또는 https:// 로 시작하는 주소여야 합니다.`)
}

/** 이미지 경로: DB 이미지(/api/images/:id), 정적 이미지(/images/..) 또는 http(s) 주소만 허용합니다. */
export function imagePath(value, label = '이미지') {
    const v = optionalString(value, label, { max: 500 })
    if (v === null) return null
    if (/^\/api\/images\/\d+$/.test(v)) return v
    if (/^\/images\/[\w\-./]+$/.test(v) && !v.includes('..')) return v
    return httpUrl(v, label)
}

export function date(value, label) {
    const v = optionalString(value, label, { max: 10 })
    if (v === null) return null
    if (!DATE_RE.test(v) || Number.isNaN(Date.parse(v))) throw badRequest(`${label} 형식이 올바르지 않습니다.`)
    return v
}

export function id(value, label = 'ID') {
    const n = Number(value)
    if (!Number.isInteger(n) || n <= 0) throw badRequest(`${label}가 올바르지 않습니다.`)
    return n
}

export function oneOf(value, allowed, label) {
    if (!allowed.includes(value)) throw badRequest(`${label} 값이 올바르지 않습니다.`)
    return value
}

export function int(value, label, { min = -2147483648, max = 2147483647 } = {}) {
    const n = Number(value)
    if (!Number.isInteger(n) || n < min || n > max) throw badRequest(`${label} 값이 올바르지 않습니다.`)
    return n
}
