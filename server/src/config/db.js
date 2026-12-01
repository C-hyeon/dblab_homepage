import mysql from 'mysql2/promise'
import { env } from './env.js'

export const pool = mysql.createPool({
    ...env.db,
    waitForConnections: true,
    connectionLimit: 10,
    charset: 'utf8mb4',
    // DATE/DATETIME 을 'YYYY-MM-DD' 형태의 문자열로 받아 타임존 변환 문제를 피합니다.
    dateStrings: true,
})

/** 트랜잭션 헬퍼: 콜백이 throw 하면 자동으로 롤백합니다. */
export async function withTransaction(fn) {
    const conn = await pool.getConnection()
    try {
        await conn.beginTransaction()
        const result = await fn(conn)
        await conn.commit()
        return result
    } catch (err) {
        await conn.rollback()
        throw err
    } finally {
        conn.release()
    }
}
