import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cookieParser from 'cookie-parser'
import { env } from './config/env.js'
import { pool } from './config/db.js'
import { authenticate } from './middleware/auth.js'
import { errorHandler } from './middleware/error.js'
import { UPLOAD_DIR } from './middleware/upload.js'
import authRouter from './routes/auth.js'
import usersRouter from './routes/users.js'
import membersRouter from './routes/members.js'
import projectsRouter from './routes/projects.js'
import adminRouter from './routes/admin.js'
import uploadsRouter from './routes/uploads.js'
import noticesRouter from './routes/notices.js'

// 시작 시 JWT_SECRET 누락을 바로 알려줍니다.
void env.jwt.secret

const app = express()
app.disable('x-powered-by')
if (env.trustProxy) app.set('trust proxy', 1)

app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

fs.mkdirSync(UPLOAD_DIR, { recursive: true })
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', index: false }))

app.use('/api', authenticate)
app.get('/api/health', (req, res) => res.json({ ok: true }))
app.use('/api/auth', authRouter)
app.use('/api/users', usersRouter)
app.use('/api/members', membersRouter)
app.use('/api/projects', projectsRouter)
app.use('/api/admin', adminRouter)
app.use('/api/uploads', uploadsRouter)
app.use('/api/notices', noticesRouter)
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
    } catch (err) {
        console.error(`[db] MySQL 연결 실패: ${err.message}`)
        console.error('     server/.env 의 DB 설정을 확인하고 `npm run db:init` 을 실행했는지 확인하세요.')
    }
})
