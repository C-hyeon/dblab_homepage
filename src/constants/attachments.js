// 서버(server/src/services/attachments.js)의 제한과 같게 맞춥니다.
export const MAX_ATTACHMENT_MB = 50
export const MAX_ATTACHMENTS = 10

export const ATTACHMENT_EXTS = [
    'pdf', 'hwp', 'hwpx', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'csv', 'txt', 'md',
    'zip', '7z', 'tar', 'gz',
    'jpg', 'jpeg', 'png', 'gif', 'webp',
    'ipynb', 'sql', 'json',
]

/** <input accept> 값 */
export const ATTACHMENT_ACCEPT = ATTACHMENT_EXTS.map((e) => `.${e}`).join(',')

export function extOf(name = '') {
    const i = name.lastIndexOf('.')
    return i > 0 ? name.slice(i + 1).toLowerCase() : ''
}

export function formatSize(bytes = 0) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export const attachmentUrl = (id) => `/api/attachments/${id}/download`

/** 파일 종류 (아이콘·색 구분용) */
const KINDS = {
    pdf: ['pdf'],
    word: ['doc', 'docx', 'hwp', 'hwpx'],
    sheet: ['xls', 'xlsx', 'csv'],
    slide: ['ppt', 'pptx'],
    archive: ['zip', '7z', 'tar', 'gz'],
    image: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
    code: ['ipynb', 'sql', 'json', 'md'],
}
const KIND_OF = Object.fromEntries(Object.entries(KINDS).flatMap(([kind, exts]) => exts.map((e) => [e, kind])))
export const fileKind = (name) => KIND_OF[extOf(name)] ?? 'text'

/** 편집 화면 목록의 React key */
let seq = 0
export const nextFileKey = () => `f${++seq}`

/** 서버에서 받은 첨부파일 목록 → 편집용 항목 (AttachmentField 의 items) */
export const toAttachmentItems = (list = []) =>
    list.map((a) => ({ key: nextFileKey(), status: 'done', id: a.id, name: a.name, size: a.size }))
