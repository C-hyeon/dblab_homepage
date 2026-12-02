import multer from 'multer'
import { HttpError } from '../utils/httpError.js'
import { MAX_UPLOAD_MB } from './upload.js'

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
    if (err instanceof HttpError) {
        return res.status(err.status).json({ message: err.message })
    }
    if (err instanceof multer.MulterError) {
        const message = err.code === 'LIMIT_FILE_SIZE' ? `파일은 ${MAX_UPLOAD_MB}MB 이하만 업로드할 수 있습니다.` : '파일 업로드에 실패했습니다.'
        return res.status(400).json({ message })
    }
    if (err?.type === 'entity.parse.failed') {
        return res.status(400).json({ message: '요청 형식이 올바르지 않습니다.' })
    }
    if (err?.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ message: '이미 사용 중인 값입니다.' })
    }
    if (err?.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(400).json({ message: '참조하는 대상이 존재하지 않습니다.' })
    }

    console.error(err)
    res.status(500).json({ message: '서버 오류가 발생했습니다.' })
}
