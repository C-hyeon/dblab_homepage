import { FaDatabase, FaFolderOpen, FaGamepad, FaGlobe, FaRobot } from 'react-icons/fa'

const ICONS = {
    web: FaGlobe,
    game: FaGamepad,
    ai: FaRobot,
    database: FaDatabase,
    etc: FaFolderOpen,
}

export default function CategoryIcon({ category }) {
    const Icon = ICONS[category] ?? FaFolderOpen
    return <Icon aria-hidden="true" />
}
