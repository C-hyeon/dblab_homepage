import multer from 'multer'
import { badRequest } from '../utils/httpError.js'
import { ATTACHMENT_DIR, ATTACHMENT_EXTS, MAX_ATTACHMENT_MB, ensureAttachmentDir, extOf, newStoredName } from '../services/attachments.js'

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

/**
 * 첨부파일: 메모리에 올리지 않고 바로 첨부파일 폴더에 저장합니다. (큰 파일도 메모리 부담 없음)
 * 저장 파일명은 UUID, 원래 이름은 req.file.originalname 으로 받아 DB 에 저장합니다.
 */
const attachmentMulter = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => ensureAttachmentDir().then(() => cb(null, ATTACHMENT_DIR), cb),
        filename: (req, file, cb) => cb(null, newStoredName()),
    }),
    defParamCharset: 'utf8',   // 한글 파일명이 깨지지 않도록
    limits: { fileSize: MAX_ATTACHMENT_MB * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
        if (ATTACHMENT_EXTS.has(extOf(file.originalname))) return cb(null, true)
        cb(badRequest(`올릴 수 없는 파일 형식입니다. (${[...ATTACHMENT_EXTS].join(', ')})`))
    },
})

/** 첨부파일 1개 받기 (필드명 file). 용량 초과 시 첨부파일 기준 메시지로 바꿔 보냅니다. */
export function attachmentUpload(req, res, next) {
    attachmentMulter.single('file')(req, res, (err) => {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
            return next(badRequest(`첨부파일은 ${MAX_ATTACHMENT_MB}MB 이하만 올릴 수 있습니다.`))
        }
        next(err)
    })
}
