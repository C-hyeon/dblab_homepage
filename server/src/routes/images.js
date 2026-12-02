import { Router } from 'express'
import { pool } from '../config/db.js'
import * as v from '../utils/validate.js'

const router = Router()

/**
 * DB 에 저장된 이미지 제공.
 * 이미지는 한 번 저장되면 내용이 바뀌지 않으므로(사진을 바꾸면 새 id 가 생김) 브라우저가 1년간 캐시합니다.
 * 캐시가 만료돼도 ETag 가 같으면 DB 에서 데이터를 읽지 않고 304 로 응답합니다.
 */
router.get('/:id', async (req, res) => {
    const id = v.id(req.params.id, '이미지 ID')
    const etag = `"img-${id}"`
    const cacheHeaders = {
        'Cache-Control': 'public, max-age=31536000, immutable',
        ETag: etag,
    }

    if (req.get('If-None-Match') === etag) {
        const [[exists]] = await pool.query('SELECT 1 AS ok FROM images WHERE id = ?', [id])
        if (exists) return res.status(304).set(cacheHeaders).end()
    }

    const [[image]] = await pool.query('SELECT mime, data FROM images WHERE id = ?', [id])
    if (!image) return res.status(404).set('Cache-Control', 'no-store').json({ message: '이미지를 찾을 수 없습니다.' })

    res.set({
        ...cacheHeaders,
        'Content-Type': image.mime,
        'Content-Length': image.data.length,
        'X-Content-Type-Options': 'nosniff',
    })
    res.end(image.data)
})

export default router
