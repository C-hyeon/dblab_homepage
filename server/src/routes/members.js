import { Router } from 'express'
import { pool } from '../config/db.js'
import { isAdmin, isMember, requireAdmin, requireMember } from '../middleware/auth.js'
import { releaseImage } from '../services/images.js'
import { fetchMember, MEMBER_COLS, PROJECT_SUMMARY_COLS, toMember } from '../services/members.js'
import { withCategories } from '../services/categories.js'
import { conflict, forbidden, notFound } from '../utils/httpError.js'
import * as v from '../utils/validate.js'

const router = Router()

/**
 * 요청 본문에서 수정 가능한 컬럼만 골라 검증합니다.
 * - 본인(랩원 권한 + 연결된 멤버): 이름, 이메일, 사진, 소개, 관심 분야, GitHub
 * - 관리자: 위 항목 + 직책, 정렬 순서, 공개 여부, 연결 계정
 */
async function pickMemberFields(body = {}, { admin }) {
    const f = {}
    if (body.name !== undefined) f.name = v.requiredString(body.name, '이름', { max: 50 })
    if (body.email !== undefined) f.email = v.email(body.email, { required: false })
    if (body.photo !== undefined) f.photo = v.imagePath(body.photo, '사진')
    if (body.bio !== undefined) f.bio = v.optionalString(body.bio, '소개', { max: 500 })
    if (body.interests !== undefined) f.interests = v.optionalString(body.interests, '관심 분야', { max: 255 })
    if (body.githubUrl !== undefined) f.github_url = v.httpUrl(body.githubUrl, 'GitHub 주소')

    if (!admin) return f

    if (body.position !== undefined) f.position = v.requiredString(body.position, '직책', { max: 30 })
    if (body.sortOrder !== undefined) f.sort_order = v.int(body.sortOrder, '정렬 순서', { min: -9999, max: 9999 })
    if (body.isVisible !== undefined) f.is_visible = body.isVisible ? 1 : 0
    if (body.userId !== undefined) {
        f.user_id = body.userId === null || body.userId === '' ? null : v.id(body.userId, '회원 ID')
        if (f.user_id) {
            const [u] = await pool.query('SELECT id FROM users WHERE id = ?', [f.user_id])
            if (!u.length) throw notFound('연결할 회원을 찾을 수 없습니다.')
        }
    }
    return f
}

async function assertUserNotLinked(userId, exceptMemberId = 0) {
    if (!userId) return
    const [rows] = await pool.query('SELECT id FROM members WHERE user_id = ? AND id <> ?', [userId, exceptMemberId])
    if (rows.length) throw conflict('이미 다른 멤버와 연결된 회원입니다.')
}

/** 멤버 목록. 관리자는 ?all=1 로 비공개 멤버까지 조회합니다. */
router.get('/', async (req, res) => {
    const showAll = isAdmin(req.user) && req.query.all === '1'
    const [rows] = await pool.query(
        `SELECT ${MEMBER_COLS},
                (SELECT COUNT(*) FROM project_members pm WHERE pm.member_id = m.id) AS projectCount
           FROM members m
          WHERE ? OR m.is_visible = 1
          ORDER BY m.sort_order, m.id`,
        [showAll],
    )
    res.json({ members: rows.map(toMember) })
})

/** 멤버 상세 + 참여 프로젝트 */
router.get('/:id', async (req, res) => {
    const member = await fetchMember(v.id(req.params.id))
    if (!member || (!member.isVisible && !isAdmin(req.user) && member.userId !== req.user?.id)) {
        throw notFound('멤버를 찾을 수 없습니다.')
    }

    const [projects] = await pool.query(
        `SELECT ${PROJECT_SUMMARY_COLS}
           FROM projects p
           JOIN project_members pm ON pm.project_id = p.id
          WHERE pm.member_id = ?
          ORDER BY COALESCE(p.start_date, DATE(p.created_at)) DESC, p.id DESC`,
        [member.id],
    )
    res.json({ member, projects: projects.map(withCategories) })
})

/** 멤버 정보 수정: 관리자 또는 본인(랩원 권한 + 연결된 멤버). 방문자는 연결돼 있어도 수정 불가 */
router.patch('/:id', requireMember, async (req, res) => {
    const member = await fetchMember(v.id(req.params.id))
    if (!member) throw notFound('멤버를 찾을 수 없습니다.')

    const admin = isAdmin(req.user)
    if (!admin && !(isMember(req.user) && member.userId === req.user.id)) {
        throw forbidden('본인의 멤버 정보만 수정할 수 있습니다.')
    }

    const fields = await pickMemberFields(req.body, { admin })
    if ('user_id' in fields) await assertUserNotLinked(fields.user_id, member.id)

    if (Object.keys(fields).length) {
        await pool.query('UPDATE members SET ? WHERE id = ?', [fields, member.id])
        // 사진을 바꿨거나 지웠으면 이전 업로드 이미지를 정리
        if ('photo' in fields && fields.photo !== member.photo) await releaseImage(member.photo)
    }
    res.json({ member: await fetchMember(member.id) })
})

/** 멤버 추가 (관리자) */
router.post('/', requireAdmin, async (req, res) => {
    const fields = await pickMemberFields(req.body, { admin: true })
    if (!fields.name) fields.name = v.requiredString(undefined, '이름')
    if ('user_id' in fields) await assertUserNotLinked(fields.user_id)

    // 정렬 순서를 지정하지 않으면 맨 뒤에 추가
    if (fields.sort_order === undefined) {
        const [[{ nextOrder }]] = await pool.query('SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextOrder FROM members')
        fields.sort_order = nextOrder
    }

    const [result] = await pool.query('INSERT INTO members SET ?', [fields])
    res.status(201).json({ member: await fetchMember(result.insertId) })
})

/** 멤버 삭제 (관리자). 프로젝트 참여 기록도 함께 삭제됩니다. */
router.delete('/:id', requireAdmin, async (req, res) => {
    const member = await fetchMember(v.id(req.params.id))
    if (!member) throw notFound('멤버를 찾을 수 없습니다.')
    await pool.query('DELETE FROM members WHERE id = ?', [member.id])
    await releaseImage(member.photo)
    res.json({ ok: true })
})

export default router
