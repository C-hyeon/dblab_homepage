import multer from 'multer'
import { badRequest } from '../utils/httpError.js'

/** 업로드 원본 최대 크기. 저장 전에 서버에서 줄이므로 휴대폰 원본 사진도 받을 수 있게 넉넉히 둡니다. */
export const MAX_UPLOAD_MB = 10

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp'])

// 디스크에 쓰지 않고 메모리로 받은 뒤 변환해 DB(images 테이블)에 저장합니다.
export const imageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
        if (ALLOWED_MIME.has(file.mimetype)) return cb(null, true)
        cb(badRequest('jpg, png, gif, webp 이미지만 업로드할 수 있습니다.'))
    },
})
