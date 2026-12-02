import { pool } from '../config/db.js'

export const MEMBER_COLS = `
    m.id, m.user_id AS userId, m.name, m.position, m.email, m.photo, m.bio, m.interests,
    m.github_url AS githubUrl, m.sort_order AS sortOrder, m.is_visible AS isVisible`

export const PROJECT_SUMMARY_COLS = `
    p.id, p.title, p.summary, p.categories, p.thumbnail,
    p.start_date AS startDate, p.end_date AS endDate`

export function toMember(row) {
    return row ? { ...row, isVisible: Boolean(row.isVisible) } : null
}

export async function fetchMember(memberId, db = pool) {
    const [rows] = await db.query(`SELECT ${MEMBER_COLS} FROM members m WHERE m.id = ?`, [memberId])
    return toMember(rows[0])
}
