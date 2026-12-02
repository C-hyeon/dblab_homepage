import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

// 실행 위치와 관계없이 server/.env 를 읽습니다.
dotenv.config({
    path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env'),
    quiet: true,
})

function required(name) {
    const value = process.env[name]
    if (!value) {
        throw new Error(`환경 변수 ${name} 이(가) 설정되지 않았습니다. server/.env 파일을 확인하세요.`)
    }
    return value
}

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

const dbHost = process.env.DB_HOST || 'localhost'
const isLocalDb = ['localhost', '127.0.0.1', '::1'].includes(dbHost)

export const env = {
    port: Number(process.env.PORT) || 4000,
    isProduction: process.env.NODE_ENV === 'production',
    trustProxy: process.env.TRUST_PROXY === '1',
    db: {
        host: dbHost,
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'dblab',
        // MySQL 8 기본 인증(caching_sha2_password)은 TLS 가 없으면 서버 공개키 조회가 필요합니다.
        // 같은 PC(localhost)의 DB 에 접속할 때만 허용하고, 원격 DB 는 DB_SSL=1 로 TLS 를 사용하세요.
        allowPublicKeyRetrieval: isLocalDb,
        ...(process.env.DB_SSL === '1' ? { ssl: { rejectUnauthorized: true } } : {}),
    },
    // 첨부파일 저장 폴더 (기본: server/storage/attachments). 상대 경로는 server/ 기준입니다.
    attachmentDir: path.resolve(serverRoot, process.env.ATTACHMENT_DIR || 'storage/attachments'),
    jwt: {
        get secret() { return required('JWT_SECRET') },
        // 로그인 유지 시간. 헤더의 남은 시간 버튼(POST /api/auth/refresh)으로 다시 이 시간만큼 연장합니다.
        expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    },
}
