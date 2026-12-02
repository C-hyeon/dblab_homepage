import { Router } from 'express'
import { requireMember } from '../middleware/auth.js'
import { imageUpload } from '../middleware/upload.js'
import { IMAGE_PURPOSES, saveImage } from '../services/images.js'
import { badRequest } from '../utils/httpError.js'
import * as v from '../utils/validate.js'

const router = Router()

/**
 * 이미지 업로드 (multipart/form-data, 필드명 image)
 * ?purpose=profile(기본) | thumbnail → 크기 축소·webp 변환 후 DB 저장 → { url: '/api/images/:id' }
 */
router.post('/', requireMember, imageUpload.single('image'), async (req, res) => {
    if (!req.file) throw badRequest('업로드할 이미지를 선택해주세요.')
    const purpose = v.oneOf(req.query.purpose ?? 'profile', IMAGE_PURPOSES, '이미지 용도')
    const image = await saveImage({ buffer: req.file.buffer, purpose, uploaderId: req.user.id })
    res.status(201).json(image)
})

export default router
