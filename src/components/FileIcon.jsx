import { FaFileAlt, FaFileArchive, FaFileCode, FaFileExcel, FaFileImage, FaFilePdf, FaFilePowerpoint, FaFileWord } from 'react-icons/fa'
import { fileKind } from '../constants/attachments'

const ICONS = {
    pdf: FaFilePdf,
    word: FaFileWord,
    sheet: FaFileExcel,
    slide: FaFilePowerpoint,
    archive: FaFileArchive,
    image: FaFileImage,
    code: FaFileCode,
    text: FaFileAlt,
}

/** 파일 이름(확장자)에 맞는 아이콘. 색은 ui.scss 의 .ui-files_icon--종류 */
export default function FileIcon({ name }) {
    const kind = fileKind(name)
    const Icon = ICONS[kind]
    return <Icon className={`ui-files_icon ui-files_icon--${kind}`} aria-hidden="true" />
}
