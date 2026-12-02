/**
 * 데이터베이스 초기화 스크립트 (여러 번 실행해도 안전합니다)
 *  1. DB_NAME 데이터베이스 생성
 *  2. db/schema.sql 로 테이블 생성
 *  3. ADMIN_EMAIL / ADMIN_PASSWORD 로 최초 관리자 계정 생성 (없을 때만)
 *  4. members 테이블이 비어 있으면 src/data/members.json 의 멤버를 등록
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import bcrypt from 'bcryptjs'
import mysql from 'mysql2/promise'
import { env } from '../src/config/env.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const SCHEMA_FILE = path.resolve(here, '../db/schema.sql')
const MEMBERS_JSON = path.resolve(here, '../../src/data/members.json')

async function main() {
    const { database, ...conn } = env.db
    if (!/^\w+$/.test(database)) throw new Error('DB_NAME 은 영문, 숫자, _ 만 사용할 수 있습니다.')

    const db = await mysql.createConnection({ ...conn, multipleStatements: true, charset: 'utf8mb4' })
    try {
        await db.query(
            `CREATE DATABASE IF NOT EXISTS \`${database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
        )
        await db.query(`USE \`${database}\``)
        await db.query(await fs.readFile(SCHEMA_FILE, 'utf8'))
        await migrate(db, database)
        console.log(`✔ 스키마 적용 완료 (${database})`)

        await createAdmin(db)
        await seedMembers(db)
    } finally {
        await db.end()
    }
}

/** 이미 만들어진 DB 를 최신 스키마로 맞춥니다. (CREATE TABLE IF NOT EXISTS 로는 바뀌지 않는 부분) */
async function migrate(db, database) {
    const column = async (table, name) => {
        const [rows] = await db.query(
            'SELECT COLUMN_TYPE AS type FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?',
            [database, table, name],
        )
        return rows[0]?.type ?? null
    }

    // 권한 2단계(user/admin) → 3단계(visitor/member/admin). 기존 user 는 visitor 로 옮깁니다.
    const roleType = await column('users', 'role')
    if (roleType && roleType.includes("'user'")) {
        await db.query("ALTER TABLE users MODIFY role ENUM('user', 'visitor', 'member', 'admin') NOT NULL DEFAULT 'visitor'")
        const [r] = await db.query("UPDATE users SET role = 'visitor' WHERE role = 'user'")
        await db.query("ALTER TABLE users MODIFY role ENUM('visitor', 'member', 'admin') NOT NULL DEFAULT 'visitor'")
        console.log(`✔ 권한 3단계로 변경 (user → visitor ${r.affectedRows}명)`)
    }

    // 갤러리 추가: images.purpose 에 gallery, 축소본 연결용 variant_of
    const purposeType = await column('images', 'purpose')
    if (purposeType && !purposeType.includes("'gallery'")) {
        await db.query("ALTER TABLE images MODIFY purpose ENUM('profile', 'thumbnail', 'gallery') NOT NULL")
        console.log('✔ images.purpose 에 gallery 추가')
    }
    if (purposeType && !(await column('images', 'variant_of'))) {
        await db.query(`ALTER TABLE images
            ADD COLUMN variant_of INT UNSIGNED NULL AFTER purpose,
            ADD KEY idx_images_variant (variant_of),
            ADD CONSTRAINT fk_images_variant FOREIGN KEY (variant_of) REFERENCES images (id) ON DELETE CASCADE`)
        console.log('✔ images.variant_of 컬럼 추가')
    }

    // 프로젝트 분류: 하나만 선택(category ENUM) → 여러 개 선택(categories SET). 기존 값은 그대로 옮겨집니다.
    if (await column('projects', 'category')) {
        const [idx] = await db.query(
            "SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'projects' AND INDEX_NAME = 'idx_projects_category'",
            [database],
        )
        if (idx.length) await db.query('ALTER TABLE projects DROP INDEX idx_projects_category')
        await db.query(`ALTER TABLE projects
            CHANGE category categories SET('web', 'game', 'ai', 'database', 'etc') NOT NULL DEFAULT 'etc'`)
        console.log('✔ projects.category → categories (분류 여러 개 선택)')
    }

    if (!(await column('users', 'must_change_password'))) {
        await db.query('ALTER TABLE users ADD COLUMN must_change_password TINYINT(1) NOT NULL DEFAULT 0 AFTER role')
        console.log('✔ users.must_change_password 컬럼 추가')
    }
}

async function createAdmin(db) {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
    const password = process.env.ADMIN_PASSWORD
    if (!email || !password) {
        console.log('… ADMIN_EMAIL / ADMIN_PASSWORD 가 없어 관리자 계정 생성을 건너뜁니다.')
        return
    }
    const [rows] = await db.query('SELECT id, role FROM users WHERE email = ?', [email])
    if (rows.length) {
        if (rows[0].role !== 'admin') await db.query("UPDATE users SET role = 'admin' WHERE id = ?", [rows[0].id])
        console.log(`✔ 관리자 계정 확인 (${email})`)
        return
    }
    const hash = await bcrypt.hash(password, 12)
    await db.query("INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, 'admin')", [
        email,
        hash,
        process.env.ADMIN_NAME || '관리자',
    ])
    console.log(`✔ 관리자 계정 생성 (${email}) — 로그인 후 비밀번호를 변경하세요.`)
}

async function seedMembers(db) {
    const [[{ cnt }]] = await db.query('SELECT COUNT(*) AS cnt FROM members')
    if (cnt > 0) {
        console.log(`… 이미 멤버 ${cnt}명이 등록되어 있어 시드를 건너뜁니다.`)
        return
    }

    let members
    try {
        members = JSON.parse(await fs.readFile(MEMBERS_JSON, 'utf8'))
    } catch {
        console.log('… src/data/members.json 이 없어 멤버 시드를 건너뜁니다. 관리자 페이지에서 멤버를 추가하세요.')
        return
    }

    for (const [i, m] of members.entries()) {
        await db.query(
            `INSERT INTO members (name, position, email, photo, sort_order, user_id)
             VALUES (?, ?, ?, ?, ?, (SELECT id FROM users WHERE email = ? LIMIT 1))`,
            [m.name, m.role || '랩원', m.email?.toLowerCase() || null, m.photo || null, i + 1, m.email?.toLowerCase() || ''],
        )
    }
    console.log(`✔ 멤버 ${members.length}명 등록 (src/data/members.json)`)
}

main().catch((err) => {
    console.error('✖ DB 초기화 실패:', err.message)
    process.exit(1)
})
