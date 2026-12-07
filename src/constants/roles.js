// 회원 권한 (서버 users.role 과 동일)
export const ROLES = [
    { value: 'admin', label: '관리자', desc: '모든 정보 생성·수정·삭제' },
    { value: 'member', label: '랩원', desc: '본인 멤버 정보·프로젝트·게시글만 생성·수정·삭제' },
    { value: 'visitor', label: '방문자', desc: '게시글 읽기, 댓글·좋아요·스크랩' },
]

export const ROLE_LABEL = Object.fromEntries(ROLES.map((r) => [r.value, r.label]))
