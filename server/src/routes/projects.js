import { Router } from 'express'
import { pool, withTransaction } from '../config/db.js'
import { isAdmin, isMember, requireMember } from '../middleware/auth.js'
import { badRequest, forbidden, notFound } from '../utils/httpError.js'
import * as v from '../utils/validate.js'
import { releaseImage } from '../services/images.js'
import { CATEGORIES, withCategories } from '../services/categories.js'
import { countColumns, removeTargetInteractions } from '../services/interactions.js'
import { MAX_ATTACHMENTS, listProjectAttachments, removeFiles } from '../services/attachments.js'

const router = Router()

const LIST_COLS = `
    p.id, p.title, p.summary, p.categories, p.thumbnail, p.tech_stack AS techStack,
    p.start_date AS startDate, p.end_date AS endDate, p.view_count AS viewCount,
    p.created_at AS createdAt`

/** 여러 프로젝트의 참여 멤버를 한 번에 조회해 { projectId: [member...] } 로 묶습니다. */
async function membersByProject(projectIds, db = pool) {
    if (!projectIds.length) return {}
    const [rows] = await db.query(
        `SELECT pm.project_id AS projectId, m.id, m.name, m.position, m.photo
           FROM project_members pm
           JOIN members m ON m.id = pm.member_id
          WHERE pm.project_id IN (?)
          ORDER BY m.sort_order, m.id`,
        [projectIds],
    )
    const map = {}
    for (const { projectId, ...m } of rows) (map[projectId] ??= []).push(m)
    return map
}

/**
 * 프로젝트 권한
 * - 관리자: 모두 수정·삭제
 * - 랩원: 본인이 작성했거나 참여 멤버인 프로젝트 수정, 본인이 작성한 프로젝트 삭제
 * - 방문자·비로그인: 읽기만
 */
function permissions(user, project, memberIds) {
    if (isAdmin(user)) return { canEdit: true, canDelete: true }
    if (!isMember(user)) return { canEdit: false, canDelete: false }
    const author = project.authorId === user.id
    const participant = Boolean(user.memberId) && memberIds.includes(user.memberId)
    return { canEdit: author || participant, canDelete: author }
}

async function loadProject(projectId) {
    const [rows] = await pool.query(
        `SELECT p.id, p.title, p.summary, p.content, p.categories, p.tech_stack AS techStack,
                p.github_url AS githubUrl, p.demo_url AS demoUrl, p.thumbnail,
                p.start_date AS startDate, p.end_date AS endDate, p.view_count AS viewCount,
                p.author_id AS authorId, u.name AS authorName,
                p.created_at AS createdAt, p.updated_at AS updatedAt
           FROM projects p
           LEFT JOIN users u ON u.id = p.author_id
          WHERE p.id = ?`,
        [projectId],
    )
    if (!rows[0]) throw notFound('프로젝트를 찾을 수 없습니다.')
    const [members, attachments] = await Promise.all([
        membersByProject([projectId]).then((map) => map[projectId] ?? []),
        listProjectAttachments(projectId),
    ])
    return { ...withCategories(rows[0]), members, attachments }
}

/** 분류 배열 검사: 하나 이상, 정해진 값만. DB SET 에는 'web,ai' 형태로 저장합니다. */
function parseCategories(value) {
    const list = Array.isArray(value) ? value : [value].filter(Boolean)
    if (!list.length) throw badRequest('분류를 하나 이상 선택해주세요.')
    for (const c of list) v.oneOf(c, CATEGORIES, '분류')
    return CATEGORIES.filter((c) => list.includes(c)).join(',')
}

async function parseProjectBody(body = {}) {
    const fields = {
        title: v.requiredString(body.title, '제목', { max: 200 }),
        categories: parseCategories(body.categories),
        summary: v.optionalString(body.summary, '한 줄 소개', { max: 300 }),
        content: v.optionalString(body.content, '내용', { max: 100_000 }),
        tech_stack: v.optionalString(body.techStack, '기술 스택', { max: 300 }),
        github_url: v.httpUrl(body.githubUrl, 'GitHub 주소'),
        demo_url: v.httpUrl(body.demoUrl, '데모 주소'),
        thumbnail: v.imagePath(body.thumbnail, '대표 이미지'),
        start_date: v.date(body.startDate, '시작일'),
        end_date: v.date(body.endDate, '종료일'),
    }
    if (fields.start_date && fields.end_date && fields.start_date > fields.end_date) {
        throw badRequest('종료일은 시작일 이후여야 합니다.')
    }

    const rawIds = Array.isArray(body.memberIds) ? body.memberIds : []
    const memberIds = [...new Set(rawIds.map((id) => v.id(id, '멤버 ID')))]
    if (memberIds.length) {
        const [rows] = await pool.query('SELECT id FROM members WHERE id IN (?)', [memberIds])
        if (rows.length !== memberIds.length) throw badRequest('존재하지 않는 멤버가 포함되어 있습니다.')
    }

    const rawFiles = Array.isArray(body.attachmentIds) ? body.attachmentIds : []
    const attachmentIds = [...new Set(rawFiles.map((id) => v.id(id, '첨부파일 ID')))]
    if (attachmentIds.length > MAX_ATTACHMENTS) throw badRequest(`첨부파일은 최대 ${MAX_ATTACHMENTS}개까지 올릴 수 있습니다.`)

    return { fields, memberIds, attachmentIds }
}

async function replaceMembers(conn, projectId, memberIds) {
    await conn.query('DELETE FROM project_members WHERE project_id = ?', [projectId])
    if (memberIds.length) {
        await conn.query('INSERT INTO project_members (project_id, member_id) VALUES ?', [
            memberIds.map((mid) => [projectId, mid]),
        ])
    }
}

/**
 * 첨부파일 연결: 목록(attachmentIds) 순서대로 프로젝트에 연결하고, 목록에서 빠진 기존 첨부파일은 DB 에서 지웁니다.
 * 연결할 수 있는 파일: 이 프로젝트에 이미 연결된 파일, 또는 본인이 올린 임시 파일(관리자는 누구 것이든)
 * 지운 파일의 저장 이름을 돌려주며, 실제 파일은 트랜잭션이 끝난 뒤 removeFiles 로 지웁니다.
 */
async function syncAttachments(conn, projectId, attachmentIds, user) {
    if (attachmentIds.length) {
        const [rows] = await conn.query(
            'SELECT id, project_id AS projectId, uploader_id AS uploaderId FROM attachments WHERE id IN (?) FOR UPDATE',
            [attachmentIds],
        )
        const found = new Map(rows.map((r) => [r.id, r]))
        for (const id of attachmentIds) {
            const a = found.get(id)
            const usable = a && (a.projectId === projectId
                || (a.projectId === null && (isAdmin(user) || a.uploaderId === user.id)))
            if (!usable) throw badRequest('사용할 수 없는 첨부파일이 포함되어 있습니다. 파일을 다시 올려주세요.')
        }
    }

    const [removed] = await conn.query(
        `SELECT id, stored_name AS storedName FROM attachments
          WHERE project_id = ? ${attachmentIds.length ? 'AND id NOT IN (?)' : ''}`,
        attachmentIds.length ? [projectId, attachmentIds] : [projectId],
    )
    if (removed.length) await conn.query('DELETE FROM attachments WHERE id IN (?)', [removed.map((r) => r.id)])

    for (const [i, id] of attachmentIds.entries()) {
        await conn.query('UPDATE attachments SET project_id = ?, sort_order = ? WHERE id = ?', [projectId, i, id])
    }
    return removed.map((r) => r.storedName)
}

/**
 * 프로젝트 목록
 * ?category=web&status=ongoing|completed&q=검색어&member=3&page=1&limit=9
 */
router.get('/', async (req, res) => {
    const where = []
    const params = []

    // 선택한 분류가 포함된 프로젝트 (여러 분류 중 하나라도 일치)
    if (req.query.category) {
        where.push('FIND_IN_SET(?, p.categories) > 0')
        params.push(v.oneOf(req.query.category, CATEGORIES, '분류'))
    }
    // 진행 중: 종료일이 없거나 아직 지나지 않음 / 완료: 종료일이 지남
    if (req.query.status) {
        const status = v.oneOf(req.query.status, ['ongoing', 'completed'], '진행 상태')
        where.push(status === 'ongoing'
            ? '(p.end_date IS NULL OR p.end_date >= CURDATE())'
            : 'p.end_date < CURDATE()')
    }
    if (req.query.member) {
        where.push('EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ?)')
        params.push(v.id(req.query.member, '멤버 ID'))
    }
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : ''
    if (q) {
        const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`
        where.push('(p.title LIKE ? OR p.summary LIKE ? OR p.tech_stack LIKE ?)')
        params.push(like, like, like)
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 9, 1), 30)
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1)

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM projects p ${whereSql}`, params)
    const [items] = await pool.query(
        `SELECT ${LIST_COLS}, ${countColumns('project', 'p')} FROM projects p ${whereSql}
          ORDER BY COALESCE(p.start_date, DATE(p.created_at)) DESC, p.id DESC
          LIMIT ? OFFSET ?`,
        [...params, limit, (page - 1) * limit],
    )

    const memberMap = await membersByProject(items.map((p) => p.id))
    res.json({
        items: items.map((p) => ({ ...withCategories(p), members: memberMap[p.id] ?? [] })),
        total,
        page,
        totalPages: Math.max(Math.ceil(total / limit), 1),
    })
})

router.get('/:id', async (req, res) => {
    const id = v.id(req.params.id)
    if (req.query.view === '1') {
        await pool.query('UPDATE projects SET view_count = view_count + 1 WHERE id = ?', [id])
    }
    const project = await loadProject(id)
    const perms = permissions(req.user, project, project.members.map((m) => m.id))
    res.json({ project: { ...project, ...perms } })
})

/** 프로젝트 등록: 로그인한 회원. 본인 멤버 프로필이 있으면 참여 멤버에 자동 포함됩니다. */
router.post('/', requireMember, async (req, res) => {
    const { fields, memberIds, attachmentIds } = await parseProjectBody(req.body)
    if (req.user.memberId && !memberIds.includes(req.user.memberId)) memberIds.unshift(req.user.memberId)

    const projectId = await withTransaction(async (conn) => {
        const [result] = await conn.query('INSERT INTO projects SET ?', [{ ...fields, author_id: req.user.id }])
        await replaceMembers(conn, result.insertId, memberIds)
        await syncAttachments(conn, result.insertId, attachmentIds, req.user)
        return result.insertId
    })
    res.status(201).json({ project: await loadProject(projectId) })
})

router.put('/:id', requireMember, async (req, res) => {
    const existing = await loadProject(v.id(req.params.id))
    const { canEdit } = permissions(req.user, existing, existing.members.map((m) => m.id))
    if (!canEdit) throw forbidden('이 프로젝트를 수정할 권한이 없습니다.')

    const { fields, memberIds, attachmentIds } = await parseProjectBody(req.body)
    const removedFiles = await withTransaction(async (conn) => {
        await conn.query('UPDATE projects SET ? WHERE id = ?', [fields, existing.id])
        await replaceMembers(conn, existing.id, memberIds)
        return syncAttachments(conn, existing.id, attachmentIds, req.user)
    })
    await removeFiles(removedFiles)
    if (fields.thumbnail !== existing.thumbnail) await releaseImage(existing.thumbnail)
    res.json({ project: await loadProject(existing.id) })
})

router.delete('/:id', requireMember, async (req, res) => {
    const existing = await loadProject(v.id(req.params.id))
    const { canDelete } = permissions(req.user, existing, existing.members.map((m) => m.id))
    if (!canDelete) throw forbidden('작성자 또는 관리자만 삭제할 수 있습니다.')

    // 첨부파일 정보는 ON DELETE CASCADE 로 함께 지워지므로, 실제 파일만 따로 삭제합니다.
    const [files] = await pool.query('SELECT stored_name AS storedName FROM attachments WHERE project_id = ?', [existing.id])
    await withTransaction(async (conn) => {
        await conn.query('DELETE FROM projects WHERE id = ?', [existing.id])
        await removeTargetInteractions('project', existing.id, conn)
    })
    await removeFiles(files.map((f) => f.storedName))
    await releaseImage(existing.thumbnail)
    res.json({ ok: true })
})

export default router
