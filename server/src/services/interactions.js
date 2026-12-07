import { pool } from '../config/db.js'
import { notFound } from '../utils/httpError.js'

/**
 * 댓글·좋아요·스크랩을 달 수 있는 게시판.
 * comments / post_likes / post_scraps 의 target_type 값과 같습니다.
 */
export const TARGETS = {
    notice: { table: 'notices', label: '공지사항' },
    project: { table: 'projects', label: '프로젝트' },
    gallery: { table: 'gallery_posts', label: '갤러리' },
}
export const TARGET_TYPES = Object.keys(TARGETS)

export const COMMENT_MAX = 1000

/** 게시글이 있는지 확인하고 { id, title, authorId } 를 돌려줍니다. */
export async function loadTarget(type, id, db = pool) {
    const [[row]] = await db.query(
        `SELECT id, title, author_id AS authorId FROM ${TARGETS[type].table} WHERE id = ?`,
        [id],
    )
    if (!row) throw notFound(`${TARGETS[type].label} 게시글을 찾을 수 없습니다.`)
    return row
}

/** 게시글을 지울 때 함께 지웁니다. (대댓글 → 댓글 순서) */
export async function removeTargetInteractions(type, id, db = pool) {
    await db.query('DELETE FROM comments WHERE target_type = ? AND target_id = ? AND parent_id IS NOT NULL', [type, id])
    await db.query('DELETE FROM comments WHERE target_type = ? AND target_id = ?', [type, id])
    await db.query('DELETE FROM post_likes WHERE target_type = ? AND target_id = ?', [type, id])
    await db.query('DELETE FROM post_scraps WHERE target_type = ? AND target_id = ?', [type, id])
}

/** 게시글 제목을 함께 조회하기 위한 JOIN (별칭 s 의 target_type/target_id 기준) */
export const TARGET_JOIN_SQL = `
    LEFT JOIN notices tn ON s.target_type = 'notice' AND tn.id = s.target_id
    LEFT JOIN projects tp ON s.target_type = 'project' AND tp.id = s.target_id
    LEFT JOIN gallery_posts tg ON s.target_type = 'gallery' AND tg.id = s.target_id`
export const TARGET_TITLE_SQL = 'COALESCE(tn.title, tp.title, tg.title)'

/**
 * 게시판 목록용 댓글 수·좋아요 수 (SELECT 절에 넣어 씁니다)
 * type 은 TARGETS 의 키, alias 는 게시글 테이블 별칭
 */
export function countColumns(type, alias) {
    if (!TARGETS[type]) throw new Error(`unknown target type: ${type}`)
    return `
        (SELECT COUNT(*) FROM comments cc
          WHERE cc.target_type = '${type}' AND cc.target_id = ${alias}.id AND cc.is_deleted = 0) AS commentCount,
        (SELECT COUNT(*) FROM post_likes pl
          WHERE pl.target_type = '${type}' AND pl.target_id = ${alias}.id) AS likeCount`
}

// 내 활동 목록의 기준 테이블 (별칭 s: target_type, target_id, created_at)
const ACTIVITY_SOURCES = {
    scraps: { from: 'post_scraps s', where: 's.user_id = ?' },
    likes: { from: 'post_likes s', where: 's.user_id = ?' },
    // 같은 글에 댓글을 여러 개 달았으면 한 번만, 가장 최근 댓글 시각으로
    comments: {
        from: `(SELECT target_type, target_id, MAX(created_at) AS created_at, COUNT(*) AS cnt
                  FROM comments WHERE author_id = ? AND is_deleted = 0
                 GROUP BY target_type, target_id) s`,
        where: '1 = 1',
    },
}
export const ACTIVITY_KINDS = Object.keys(ACTIVITY_SOURCES)

/**
 * 내 활동 목록 (최근 순, 지워진 게시글 제외)
 *  scraps: 스크랩한 글 / likes: 좋아요 표시한 글 / comments: 댓글 단 글(commentCount = 내 댓글 수)
 */
export async function listActivity(kind, userId) {
    const src = ACTIVITY_SOURCES[kind]
    const [rows] = await pool.query(
        `SELECT s.target_type AS type, s.target_id AS id, s.created_at AS at, ${TARGET_TITLE_SQL} AS title
                ${kind === 'comments' ? ', s.cnt AS commentCount' : ''}
           FROM ${src.from}
           ${TARGET_JOIN_SQL}
          WHERE ${src.where}
         HAVING title IS NOT NULL
          ORDER BY s.created_at DESC
          LIMIT 200`,
        [userId],
    )
    return rows
}
