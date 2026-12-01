export class HttpError extends Error {
    constructor(status, message) {
        super(message)
        this.status = status
    }
}

export const badRequest = (msg) => new HttpError(400, msg)
export const unauthorized = (msg = '로그인이 필요합니다.') => new HttpError(401, msg)
export const forbidden = (msg = '권한이 없습니다.') => new HttpError(403, msg)
export const notFound = (msg = '대상을 찾을 수 없습니다.') => new HttpError(404, msg)
export const conflict = (msg) => new HttpError(409, msg)
