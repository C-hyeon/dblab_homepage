import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { pool, withTransaction } from '../config/db.js'
import { isAdmin, requireAuth } from '../middleware/auth.js'
import { COMMENT_MAX, loadTarget } from '../services/interactions.js'
import { badRequest, forbidden, notFound } from '../utils/httpError.js'
import * as v from '../utils/validate.js'

/*
 * 게시글 댓글·대댓글, 좋아요, 스크랩
 * - 읽기(목록·개수)는 누구나, 쓰기는 로그인한 회원(방문자 포함)만 가능합니다.
 * - 댓글 수정·삭제: 작성자 본인, 관리자는 모든 댓글
 * - 대댓글이 달린 댓글을 지우면 '삭제된 댓글입니다.' 로 남고, 마지막 대댓글까지 지워지면 함께 사라집니다.
 */

// 도배 방지: 회원 1명당 1분에 댓글 10개
const commentLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    keyGenerator: (req) => `user:${req.user.id}`,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message: '댓글을 너무 자주 작성하고 있습니다. 잠시 후 다시 시도해주세요.' },
})

const canManage = (user, authorId) => Boolean(user) && (isAdmin(user) || authorId === user.id)

const parseContent = (body) => v.requiredString(body?.content, '댓글', { max: COMMENT_MAX })

/** DB 행 → 응답용 댓글. 삭제된 댓글은 내용·작성자를 내려주지 않습니다. */
function toComment(row, viewer, postAuthorId) {
    if (row.isDeleted) return { id: row.id, parentId: row.parentId, isDeleted: true }
    const can = canManage(viewer, row.authorId)
    return {
        id: row.id,
        parentId: row.parentId,
        isDeleted: false,
        content: row.content,
        createdAt: row.createdAt,
        editedAt: row.editedAt,
        author: row.authorId
            ? { id: row.authorId, name: row.authorName, role: row.authorRole, photo: row.authorPhoto, position: row.authorPosition }
            : null,
        isPostAuthor: Boolean(row.authorId) && row.authorId === postAuthorId,
        canEdit: can,
        canDelete: can,
    }
}

/**
 * 게시판별 라우터. index.js 에서 /api/notices/:id 처럼 게시글 주소 아래에 연결합니다.
 *   GET    /reactions   좋아요 수·내 좋아요/스크랩 여부·댓글 수
 *   PUT    /like        좋아요      DELETE /like   좋아요 취소
 *   PUT    /scrap       스크랩      DELETE /scrap  스크랩 취소
 *   GET    /comments    댓글 목록 (대댓글은 replies 로 묶음)
 *   POST   /comments    댓글 작성 { content, parentId? }
 */
export function postInteractions(type) {
    const router = Router({ mergeParams: true })
    const targetId = (req) => v.id(req.params.id)

    async function reactions(id, user) {
        const [[row]] = await pool.query(
            `SELECT (SELECT COUNT(*) FROM post_likes WHERE target_type = ? AND target_id = ?) AS likeCount,
                    (SELECT COUNT(*) FROM comments WHERE target_type = ? AND target_id = ? AND is_deleted = 0) AS commentCount,
                    EXISTS (SELECT 1 FROM post_likes WHERE target_type = ? AND target_id = ? AND user_id = ?) AS liked,
                    EXISTS (SELECT 1 FROM post_scraps WHERE target_type = ? AND target_id = ? AND user_id = ?) AS scrapped`,
            [type, id, type, id, type, id, user?.id ?? 0, type, id, user?.id ?? 0],
        )
        return {
            likeCount: Number(row.likeCount),
            commentCount: Number(row.commentCount),
            liked: Boolean(row.liked),
            scrapped: Boolean(row.scrapped),
        }
    }

    router.get('/reactions', async (req, res) => {
        const { id } = await loadTarget(type, targetId(req))
        res.json(await reactions(id, req.user))
    })

    // 좋아요·스크랩: PUT 은 추가, DELETE 는 취소 (여러 번 눌러도 결과가 같습니다)
    for (const [path, table] of [['like', 'post_likes'], ['scrap', 'post_scraps']]) {
        router.put(`/${path}`, requireAuth, async (req, res) => {
            const { id } = await loadTarget(type, targetId(req))
            await pool.query(`INSERT IGNORE INTO ${table} (user_id, target_type, target_id) VALUES (?, ?, ?)`, [req.user.id, type, id])
            res.json(await reactions(id, req.user))
        })
        router.delete(`/${path}`, requireAuth, async (req, res) => {
            const id = targetId(req)
            await pool.query(`DELETE FROM ${table} WHERE user_id = ? AND target_type = ? AND target_id = ?`, [req.user.id, type, id])
            res.json(await reactions(id, req.user))
        })
    }

    router.get('/comments', async (req, res) => {
        const target = await loadTarget(type, targetId(req))
        const [rows] = await pool.query(
            `SELECT c.id, c.parent_id AS parentId, c.content, c.is_deleted AS isDeleted,
                    c.created_at AS createdAt, c.edited_at AS editedAt,
                    c.author_id AS authorId, u.name AS authorName, u.role AS authorRole,
                    m.photo AS authorPhoto, m.position AS authorPosition
               FROM comments c
               LEFT JOIN users u ON u.id = c.author_id
               LEFT JOIN members m ON m.user_id = c.author_id
              WHERE c.target_type = ? AND c.target_id = ?
              ORDER BY c.created_at, c.id`,
            [type, target.id],
        )

        const roots = []
        const byId = new Map()
        for (const row of rows) {
            const comment = toComment(row, req.user, target.authorId)
            if (row.parentId) {
                byId.get(row.parentId)?.replies.push(comment)
            } else {
                comment.replies = []
                byId.set(row.id, comment)
                roots.push(comment)
            }
        }
        res.json({
            // 대댓글이 모두 지워진 '삭제된 댓글'은 보여줄 필요가 없습니다.
            comments: roots.filter((c) => !c.isDeleted || c.replies.length),
            total: rows.filter((r) => !r.isDeleted).length,
        })
    })

    router.post('/comments', requireAuth, commentLimiter, async (req, res) => {
        const content = parseContent(req.body)
        const parentId = req.body?.parentId == null ? null : v.id(req.body.parentId, '댓글 ID')

        const id = await withTransaction(async (conn) => {
            const target = await loadTarget(type, targetId(req), conn)
            if (parentId) {
                // 답글을 다는 동안 원댓글이 지워지지 않도록 잠급니다.
                const [[parent]] = await conn.query(
                    `SELECT id, parent_id AS parentId, is_deleted AS isDeleted FROM comments
                      WHERE id = ? AND target_type = ? AND target_id = ? FOR UPDATE`,
                    [parentId, type, target.id],
                )
                if (!parent) throw notFound('답글을 달 댓글을 찾을 수 없습니다.')
                if (parent.parentId) throw badRequest('답글에는 다시 답글을 달 수 없습니다.')
                if (parent.isDeleted) throw badRequest('삭제된 댓글에는 답글을 달 수 없습니다.')
            }
            const [result] = await conn.query('INSERT INTO comments SET ?', [{
                target_type: type,
                target_id: target.id,
                parent_id: parentId,
                author_id: req.user.id,
                content,
            }])
            return result.insertId
        })
        res.status(201).json({ comment: { id } })
    })

    return router
}

/**
 * 댓글 수정·삭제 (/api/comments/:id)
 *   PATCH  { content }  수정 — 작성자 본인 또는 관리자
 *   DELETE              삭제 — 작성자 본인 또는 관리자
 */
export const commentsRouter = Router()
commentsRouter.use(requireAuth)

async function lockComment(conn, id, user) {
    const [[row]] = await conn.query(
        `SELECT id, parent_id AS parentId, author_id AS authorId, is_deleted AS isDeleted
           FROM comments WHERE id = ? FOR UPDATE`,
        [id],
    )
    if (!row || row.isDeleted) throw notFound('댓글을 찾을 수 없습니다.')
    if (!canManage(user, row.authorId)) throw forbidden('본인이 작성한 댓글만 수정·삭제할 수 있습니다.')
    return row
}

commentsRouter.patch('/:id', async (req, res) => {
    const content = parseContent(req.body)
    await withTransaction(async (conn) => {
        const row = await lockComment(conn, v.id(req.params.id, '댓글 ID'), req.user)
        await conn.query('UPDATE comments SET content = ?, edited_at = NOW() WHERE id = ?', [content, row.id])
    })
    res.json({ ok: true })
})

commentsRouter.delete('/:id', async (req, res) => {
    const result = await withTransaction(async (conn) => {
        const row = await lockComment(conn, v.id(req.params.id, '댓글 ID'), req.user)
        const countReplies = async (parentId) => {
            const [[{ cnt }]] = await conn.query('SELECT COUNT(*) AS cnt FROM comments WHERE parent_id = ?', [parentId])
            return cnt
        }

        if (!row.parentId) {
            // 대댓글이 있으면 내용만 지우고 '삭제된 댓글'로 남깁니다.
            if (await countReplies(row.id)) {
                await conn.query("UPDATE comments SET is_deleted = 1, content = '' WHERE id = ?", [row.id])
                return 'soft'
            }
            await conn.query('DELETE FROM comments WHERE id = ?', [row.id])
            return 'hard'
        }

        // 대댓글 삭제. 원댓글이 이미 삭제된 상태이고 남은 대댓글이 없으면 원댓글도 정리합니다.
        const [[parent]] = await conn.query('SELECT is_deleted AS isDeleted FROM comments WHERE id = ? FOR UPDATE', [row.parentId])
        await conn.query('DELETE FROM comments WHERE id = ?', [row.id])
        if (parent?.isDeleted && !(await countReplies(row.parentId))) {
            await conn.query('DELETE FROM comments WHERE id = ?', [row.parentId])
        }
        return 'hard'
    })
    res.json({ ok: true, softDeleted: result === 'soft' })
})
