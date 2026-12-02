export class ApiError extends Error {
    constructor(status, message) {
        super(message)
        this.status = status
    }
}

/**
 * /api 요청 래퍼. 인증 쿠키를 함께 보내고, 실패 시 서버 메시지를 담은 ApiError 를 던집니다.
 * body 가 FormData 면 그대로, 객체면 JSON 으로 전송합니다.
 */
export async function api(path, { method = 'GET', body, signal } = {}) {
    const init = { method, credentials: 'include', headers: {}, signal }
    if (body instanceof FormData) {
        init.body = body
    } else if (body !== undefined) {
        init.headers['Content-Type'] = 'application/json'
        init.body = JSON.stringify(body)
    }

    let res
    try {
        res = await fetch(`/api${path}`, init)
    } catch (err) {
        if (err.name === 'AbortError') throw err
        throw new ApiError(0, '서버에 연결할 수 없습니다. 서버가 실행 중인지 확인해주세요.')
    }

    const text = await res.text()
    let data = null
    try {
        data = text ? JSON.parse(text) : null
    } catch {
        data = null
    }

    if (!res.ok) {
        const fallback = res.status >= 500 && !data ? '서버에 연결할 수 없습니다. 서버가 실행 중인지 확인해주세요.' : '요청 처리 중 오류가 발생했습니다.'
        throw new ApiError(res.status, data?.message || fallback)
    }
    return data
}

/**
 * 이미지 업로드 → 서버에서 크기를 줄여 DB 에 저장합니다.
 * { url: '/api/images/:id', thumbUrl?(갤러리 축소본), width, height } 를 돌려줍니다.
 */
export async function uploadImageInfo(file, purpose = 'profile', { signal } = {}) {
    const fd = new FormData()
    fd.append('image', file)
    return api(`/uploads${toQuery({ purpose })}`, { method: 'POST', body: fd, signal })
}

/** 이미지 업로드 후 주소('/api/images/:id')만 돌려줍니다. */
export async function uploadImage(file, purpose = 'profile') {
    const { url } = await uploadImageInfo(file, purpose)
    return url
}

/** URLSearchParams 로 변환 (빈 값 제외) */
export function toQuery(params) {
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([k, val]) => {
        if (val !== undefined && val !== null && val !== '') qs.set(k, val)
    })
    const s = qs.toString()
    return s ? `?${s}` : ''
}

/**
 * 첨부파일 업로드 (진행률 표시를 위해 fetch 대신 XMLHttpRequest 사용)
 * onProgress(0~100) 로 진행률을 알려주고, { attachment: { id, name, mime, size } } 를 돌려줍니다.
 * signal 로 취소하면 AbortError 를 던집니다.
 */
export function uploadAttachment(file, { onProgress, signal } = {}) {
    return new Promise((resolve, reject) => {
        if (signal?.aborted) return reject(new DOMException('업로드를 취소했습니다.', 'AbortError'))

        const xhr = new XMLHttpRequest()
        xhr.open('POST', '/api/attachments')
        xhr.withCredentials = true

        xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) onProgress?.(Math.min(99, Math.round((e.loaded / e.total) * 100)))
        }
        xhr.onload = () => {
            let data = null
            try {
                data = xhr.responseText ? JSON.parse(xhr.responseText) : null
            } catch {
                data = null
            }
            if (xhr.status >= 200 && xhr.status < 300) {
                onProgress?.(100)
                resolve(data)
            } else {
                reject(new ApiError(xhr.status, data?.message || '파일 업로드에 실패했습니다.'))
            }
        }
        xhr.onerror = () => reject(new ApiError(0, '업로드 중 연결이 끊겼습니다. 파일 형식·용량을 확인하고 다시 시도해주세요.'))
        xhr.onabort = () => reject(new DOMException('업로드를 취소했습니다.', 'AbortError'))
        signal?.addEventListener('abort', () => xhr.abort(), { once: true })

        const fd = new FormData()
        fd.append('file', file)
        xhr.send(fd)
    })
}
