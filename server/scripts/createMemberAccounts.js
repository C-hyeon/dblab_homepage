/**
 * 랩원 계정 일괄 생성
 *  members 테이블에서 이메일이 있고 아직 계정이 연결되지 않은 멤버(졸업생 포함)마다
 *  같은 이메일로 users 계정을 만들고(role = member) 멤버와 연결합니다.
 *
 *  - 초기 비밀번호: 실행 인자 또는 MEMBER_DEFAULT_PASSWORD, 없으면 1234
 *  - 첫 로그인 후 비밀번호를 바꾸기 전에는 쓰기 기능이 막힙니다(must_change_password = 1).
 *  - 이미 같은 이메일로 가입한 계정이 있으면 새로 만들지 않고 연결 + member 권한만 부여합니다.
 *    (관리자 계정은 권한을 낮추지 않습니다)
 *
 *  사용: npm run db:member-accounts            (server 폴더)
 *        npm run db:member-accounts -- 임시비번   (초기 비밀번호 지정)
 */
import bcrypt from 'bcryptjs'
import { pool, withTransaction } from '../src/config/db.js'

const password = process.argv[2] || process.env.MEMBER_DEFAULT_PASSWORD || '1234'

async function main() {
    const hash = await bcrypt.hash(password, 12)
    const [members] = await pool.query(
        `SELECT id, name, LOWER(email) AS email FROM members
          WHERE user_id IS NULL AND email IS NOT NULL AND email <> ''
          ORDER BY sort_order, id`,
    )
    if (!members.length) {
        console.log('… 계정을 만들 멤버가 없습니다. (이메일이 없거나 이미 모두 연결됨)')
        return
    }

    for (const m of members) {
        const result = await withTransaction(async (conn) => {
            const [[existing]] = await conn.query('SELECT id, role FROM users WHERE email = ?', [m.email])
            let userId = existing?.id
            if (existing) {
                const [[linked]] = await conn.query('SELECT id FROM members WHERE user_id = ?', [userId])
                if (linked) return `건너뜀 — ${m.email} 계정이 이미 다른 멤버와 연결됨`
                if (existing.role !== 'admin') {
                    await conn.query("UPDATE users SET role = 'member' WHERE id = ?", [userId])
                }
            } else {
                const [r] = await conn.query(
                    "INSERT INTO users (email, password_hash, name, role, must_change_password) VALUES (?, ?, ?, 'member', 1)",
                    [m.email, hash, m.name],
                )
                userId = r.insertId
            }
            await conn.query('UPDATE members SET user_id = ? WHERE id = ?', [userId, m.id])
            return existing ? '기존 계정 연결' : '계정 생성'
        })
        console.log(`✔ ${m.name} (${m.email}) — ${result}`)
    }
}

main()
    .catch((err) => {
        console.error('✖ 실패:', err.message)
        process.exitCode = 1
    })
    .finally(() => pool.end())
