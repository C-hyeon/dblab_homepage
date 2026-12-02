// 상단 메뉴(드롭다운)와 푸터 사이트맵이 함께 쓰는 메뉴 구조
export const NAV = [
    {
        label: '소개',
        to: '/intro',
        children: [
            { label: '연구실 소개', to: '/intro' },
            { label: '연구 분야', to: '/intro#research' },
            { label: '오시는 길', to: '/etc#location' },
        ],
    },
    {
        label: '구성원',
        to: '/members',
        children: [
            { label: '지도교수', to: '/members#professor' },
            { label: '멤버', to: '/members#members' },
            { label: '졸업생', to: '/members#alumni' },
        ],
    },
    {
        label: '프로젝트',
        to: '/projects',
        children: [
            { label: '전체 프로젝트', to: '/projects' },
            { label: '진행 중', to: '/projects?status=ongoing' },
            { label: '완료', to: '/projects?status=completed' },
        ],
    },
    {
        label: '커뮤니티',
        to: '/notices',
        children: [
            { label: '공지사항', to: '/notices' },
            { label: '갤러리', to: '/gallery' },
            { label: '랩원 모집', to: '/etc#recruit' },
        ],
    },
]

export const LAB_INFO = {
    name: '데이터베이스 연구실',
    nameEn: 'Database & Application System Lab',
    university: '대진대학교',
    address: '경기도 포천시 호국로 1007(선단동) 대진대학교 이공학관 다동 B9-403호',
    room: '데이터베이스 및 응용시스템 실습실',
}

/** 현재 경로가 메뉴 그룹에 속하는지 (/etc 처럼 여러 그룹에 걸친 페이지는 첫 그룹만 활성) */
export function isGroupActive(group, pathname) {
    const base = (to) => to.split(/[?#]/)[0]
    if (pathname === base(group.to) || pathname.startsWith(`${base(group.to)}/`)) return true
    // 하위 메뉴 경로와 그 상세 경로(/gallery → /gallery/5)도 해당 그룹으로 표시
    const matches = (c) => base(c.to) !== '/' && (pathname === base(c.to) || pathname.startsWith(`${base(c.to)}/`))
    const owner = NAV.find((g) => g.children.some(matches))
    return owner === group
}
