import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { imageUpload } from '../middleware/upload.js'
import { badRequest } from '../utils/httpError.js'

const router = Router()

/** 이미지 업로드 (multipart/form-data, 필드명 image) → { url } */
router.post('/', requireAuth, imageUpload.single('image'), (req, res) => {
    if (!req.file) throw badRequest('업로드할 이미지를 선택해주세요.')
    res.status(201).json({ url: `/uploads/${req.file.filename}` })
})

export default router
