// 홈 화면 프로젝트 카드(projects.json)의 icon 값과 분류를 맞춥니다.
export const CATEGORIES = [
    { value: 'web', label: '웹 / 앱', icon: 'globe' },
    { value: 'game', label: '게임', icon: 'gamepad' },
    { value: 'ai', label: '인공지능 (AI)', icon: 'robot' },
    { value: 'database', label: '데이터베이스', icon: 'database' },
    { value: 'etc', label: '기타', icon: 'etc' },
]

export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.value, c.label]))

/** 프로젝트 분류(여러 개) → '웹 / 앱 · 인공지능 (AI)' */
export const categoryLabels = (categories = []) => categories.map((c) => CATEGORY_LABEL[c]).filter(Boolean).join(' · ')

/** 대표 아이콘에 쓸 첫 번째 분류 */
export const mainCategory = (categories = []) => categories[0] ?? 'etc'
export const ICON_TO_CATEGORY = Object.fromEntries(CATEGORIES.map((c) => [c.icon, c.value]))

export const DEFAULT_PHOTO = '/images/members/userDefaultImg.png'

export const POSITIONS = ['랩장', '랩원', '수습랩원', '졸업생']

export function formatPeriod(start, end) {
    const fmt = (d) => (d ? d.slice(0, 7).replace('-', '.') : '')
    if (!start && !end) return ''
    if (start && !end) return `${fmt(start)} ~ 진행 중`
    return `${fmt(start)} ~ ${fmt(end)}`
}

export const STATUSES = [
    { value: 'ongoing', label: '진행 중' },
    { value: 'completed', label: '완료' },
]

/** 종료일이 없거나 오늘 이후면 진행 중 (서버의 status 필터와 같은 기준) */
export function projectStatus(endDate) {
    if (!endDate) return 'ongoing'
    const d = new Date()
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return endDate >= today ? 'ongoing' : 'completed'
}

export function formatDate(d) {
    return d ? d.slice(0, 10).replaceAll('-', '.') : ''
}

export function splitTags(str) {
    return (str || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
}
