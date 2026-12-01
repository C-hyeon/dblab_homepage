import {
    FaCode,
    FaDatabase,
    FaGlobe,
    FaLayerGroup,
    FaProjectDiagram,
    FaShieldAlt,
    FaVrCardboard,
} from 'react-icons/fa'

const ICONS = {
    vr: FaVrCardboard,
    web: FaGlobe,
    security: FaShieldAlt,
    database: FaDatabase,
    design: FaProjectDiagram,
    convergence: FaLayerGroup,
    code: FaCode,
}

export default function ResearchIcon({ name }) {
    const Icon = ICONS[name] ?? FaDatabase
    return <Icon aria-hidden="true" />
}
