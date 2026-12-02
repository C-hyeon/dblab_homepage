import { pool } from '../config/db.js'

/** 클라이언트에 내려줄 회원 정보 (비밀번호 해시 제외) */
export async function findPublicUser(userId, db = pool) {
    const [rows] = await db.query(
        `SELECT u.id, u.email, u.name, u.role, u.must_change_password AS mustChangePassword,
                u.created_at AS createdAt, m.id AS memberId
           FROM users u
           LEFT JOIN members m ON m.user_id = u.id
          WHERE u.id = ?`,
        [userId],
    )
    return rows[0] ? { ...rows[0], mustChangePassword: Boolean(rows[0].mustChangePassword) } : null
}
