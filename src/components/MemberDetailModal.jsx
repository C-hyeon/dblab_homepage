import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FaChevronRight, FaGithub } from 'react-icons/fa'
import { api } from '../api/client'
import { DEFAULT_PHOTO, categoryLabels, formatPeriod, mainCategory } from '../constants/project'
import CategoryIcon from './CategoryIcon'
import Modal from './Modal'

/** 멤버 클릭 시: 멤버 정보 + 참여 프로젝트 목록 → 프로젝트 클릭 시 게시판 상세로 이동 */
export default function MemberDetailModal({ memberId, onClose, canEdit, onEdit }) {
    return (
        <Modal open={Boolean(memberId)} onClose={onClose} title="멤버 정보" wide>
            {memberId && <MemberDetail memberId={memberId} canEdit={canEdit} onEdit={onEdit} />}
        </Modal>
    )
}

function MemberDetail({ memberId, canEdit, onEdit }) {
    const [data, setData] = useState(null)
    const [error, setError] = useState('')

    useEffect(() => {
        const ctrl = new AbortController()
        api(`/members/${memberId}`, { signal: ctrl.signal })
            .then(setData)
            .catch((err) => err.name !== 'AbortError' && setError(err.message))
        return () => ctrl.abort()
    }, [memberId])

    if (error) return <p className="ui-status ui-status--error">{error}</p>
    if (!data) return <p className="ui-status">불러오는 중…</p>

    const { member, projects } = data

    return (
        <div className="member-detail">
            <div className="member-detail_profile">
                <img src={member.photo || DEFAULT_PHOTO} alt={`${member.name} 사진`} />
                <div className="member-detail_info">
                    <h3>{member.name} <span className="ui-badge">{member.position}</span></h3>
                    {member.email && <a href={`mailto:${member.email}`}>{member.email}</a>}
                    {member.interests && <p><strong>관심 분야</strong> {member.interests}</p>}
                    {member.githubUrl && (
                        <a className="member-detail_github" href={member.githubUrl} target="_blank" rel="noreferrer">
                            <FaGithub /> GitHub
                        </a>
                    )}
                    {member.bio && <p className="member-detail_bio">{member.bio}</p>}
                    {canEdit && (
                        <button type="button" className="ui-btn ui-btn--sm" onClick={() => onEdit(member)}>
                            정보 수정
                        </button>
                    )}
                </div>
            </div>

            <div className="member-detail_projects">
                <h4>참여 프로젝트 <span className="ui-count">{projects.length}</span></h4>
                {projects.length === 0 ? (
                    <p className="ui-empty">아직 등록된 프로젝트가 없습니다.</p>
                ) : (
                    <ul className="member-detail_list">
                        {projects.map((p) => (
                            <li key={p.id}>
                                <Link to={`/projects/${p.id}`} className="member-detail_item">
                                    <span className="member-detail_icon"><CategoryIcon category={mainCategory(p.categories)} /></span>
                                    <span className="member-detail_text">
                                        <strong>{p.title}</strong>
                                        <small>
                                            {categoryLabels(p.categories)}
                                            {formatPeriod(p.startDate, p.endDate) && ` · ${formatPeriod(p.startDate, p.endDate)}`}
                                        </small>
                                    </span>
                                    <FaChevronRight className="member-detail_arrow" aria-hidden="true" />
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
                {projects.length > 0 && (
                    <Link className="ui-link" to={`/projects?member=${member.id}`}>
                        프로젝트 게시판에서 모아보기 →
                    </Link>
                )}
            </div>
        </div>
    )
}
