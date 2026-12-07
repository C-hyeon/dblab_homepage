// 댓글·좋아요·스크랩을 쓰는 게시판 (서버 services/interactions.js 의 TARGETS 와 같은 값)
export const POST_TYPES = {
    notice: { label: '공지사항', api: '/notices', path: '/notices' },
    project: { label: '프로젝트', api: '/projects', path: '/projects' },
    gallery: { label: '갤러리', api: '/gallery', path: '/gallery' },
}

export const COMMENT_MAX = 1000

/** 'YYYY-MM-DD HH:MM:SS' → 'YYYY.MM.DD HH:MM' */
export function formatDateTime(d) {
    return d ? `${d.slice(0, 10).replaceAll('-', '.')} ${d.slice(11, 16)}` : ''
}
