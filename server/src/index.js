import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cookieParser from 'cookie-parser'
import { env } from './config/env.js'
import { pool } from './config/db.js'
import { sweepOrphanImages } from './services/images.js'
import { ensureAttachmentDir, sweepOrphanAttachments } from './services/attachments.js'
import { authenticate, requirePasswordChanged } from './middleware/auth.js'
import { errorHandler } from './middleware/error.js'
import authRouter from './routes/auth.js'
import usersRouter from './routes/users.js'
import membersRouter from './routes/members.js'
import projectsRouter from './routes/projects.js'
import adminRouter from './routes/admin.js'
import uploadsRouter from './routes/uploads.js'
import imagesRouter from './routes/images.js'
import noticesRouter from './routes/notices.js'
import galleryRouter from './routes/gallery.js'
import attachmentsRouter from './routes/attachments.js'
import { commentsRouter, postInteractions } from './routes/interactions.js'

// 시작 시 JWT_SECRET 누락을 바로 알려줍니다.
void env.jwt.secret

const app = express()
app.disable('x-powered-by')
if (env.trustProxy) app.set('trust proxy', 1)

app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

// DB 이미지는 로그인 정보가 필요 없으므로 인증(매 요청 DB 조회)보다 먼저 연결합니다.
app.use('/api/images', imagesRouter)

app.use('/api', authenticate)
app.use('/api', requirePasswordChanged)
app.get('/api/health', (req, res) => res.json({ ok: true }))
app.use('/api/auth', authRouter)
// 게시글 댓글·좋아요·스크랩 (/api/notices/:id/comments 등). 각 게시판 라우터보다 먼저 연결합니다.
app.use('/api/notices/:id', postInteractions('notice'))
app.use('/api/projects/:id', postInteractions('project'))
app.use('/api/gallery/:id', postInteractions('gallery'))
app.use('/api/comments', commentsRouter)
app.use('/api/users', usersRouter)
app.use('/api/members', membersRouter)
app.use('/api/projects', projectsRouter)
app.use('/api/admin', adminRouter)
app.use('/api/uploads', uploadsRouter)
app.use('/api/notices', noticesRouter)
app.use('/api/gallery', galleryRouter)
app.use('/api/attachments', attachmentsRouter)
app.use('/api', (req, res) => res.status(404).json({ message: '요청한 API를 찾을 수 없습니다.' }))

// 운영 환경: 빌드된 React 앱(dist)을 함께 서빙합니다.
const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../dist')
if (env.isProduction && fs.existsSync(distDir)) {
    app.use(express.static(distDir))
    app.get('/{*splat}', (req, res) => res.sendFile(path.join(distDir, 'index.html')))
}

app.use(errorHandler)

app.listen(env.port, async () => {
    console.log(`[server] http://localhost:${env.port}`)
    try {
        await pool.query('SELECT 1')
        console.log(`[db] MySQL 연결 성공 (${env.db.user}@${env.db.host}:${env.db.port}/${env.db.database})`)
        await ensureAttachmentDir()
        scheduleSweeps()
    } catch (err) {
        console.error(`[db] MySQL 연결 실패: ${err.message}`)
        console.error('     server/.env 의 DB 설정을 확인하고 `npm run db:init` 을 실행했는지 확인하세요.')
    }
})

/** 업로드 후 저장하지 않은 이미지·첨부파일을 시작 시 + 6시간마다 정리합니다. */
function scheduleSweeps() {
    const run = () => {
        sweepOrphanImages()
            .then((n) => n && console.log(`[images] 사용하지 않는 이미지 ${n}개 정리`))
            .catch((err) => console.error('[images] 정리 실패:', err.message))
        sweepOrphanAttachments()
            .then((n) => n && console.log(`[attachments] 사용하지 않는 첨부파일 ${n}개 정리`))
            .catch((err) => console.error('[attachments] 정리 실패:', err.message))
    }
    run()
    setInterval(run, 6 * 60 * 60 * 1000).unref()
}
