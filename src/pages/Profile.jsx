import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FaGithub, FaPen, FaPlus } from 'react-icons/fa'
import { api } from '../api/client'
import { DEFAULT_PHOTO, categoryLabels, formatDate, formatPeriod, mainCategory } from '../constants/project'
import { ROLE_LABEL } from '../constants/roles'
import CategoryIcon from '../components/CategoryIcon'
import MemberEditModal from '../components/MemberEditModal'
import MyActivity from '../components/MyActivity'
import useAuth from '../hooks/useAuth'
import useTitle from '../hooks/useTitle'
import '../styles/profile.scss'

export default function Profile() {
    useTitle('PROFILE | DATABASE LAB')
    const { isAdmin, isMember } = useAuth()
    const [data, setData] = useState(null)
    const [error, setError] = useState('')
    const [editing, setEditing] = useState(false)

    const load = useCallback(async () => {
        try {
            setData(await api('/users/me/profile'))
        } catch (err) {
            setError(err.message)
        }
    }, [])

    useEffect(() => {
        load()
    }, [load])

    if (error) return <p className="ui-status ui-status--error">{error}</p>
    if (!data) return <p className="ui-status">불러오는 중…</p>

    const { user, member, projects } = data

    return (
        <section className="profile">
            <h1>내 프로필</h1>

            <div className="profile_grid">
                <article className="ui-panel">
                    <header className="ui-panel_header">
                        <h2>계정 정보</h2>
                        <Link to="/profile/edit" className="ui-btn ui-btn--ghost ui-btn--sm">회원정보 수정</Link>
                    </header>
                    <dl className="profile_dl">
                        <dt>이름</dt>
                        <dd>{user.name}</dd>
                        <dt>이메일</dt>
                        <dd>{user.email}</dd>
                        <dt>권한</dt>
                        <dd>
                            <span className={`ui-badge${user.role === 'admin' ? ' ui-badge--admin' : ''}`}>
                                {ROLE_LABEL[user.role] ?? user.role}
                            </span>
                            {isAdmin && <Link className="ui-link profile_admin-link" to="/admin">관리자 페이지 →</Link>}
                        </dd>
                        <dt>가입일</dt>
                        <dd>{formatDate(user.createdAt)}</dd>
                    </dl>
                </article>

                <article className="ui-panel">
                    <header className="ui-panel_header">
                        <h2>멤버 정보</h2>
                        {member && isMember && (
                            <button type="button" className="ui-btn ui-btn--sm" onClick={() => setEditing(true)}>
                                <FaPen /> 수정
                            </button>
                        )}
                    </header>
                    {member ? (
                        <div className="profile_member">
                            <img src={member.photo || DEFAULT_PHOTO} alt={`${member.name} 사진`} />
                            <div>
                                <h3>{member.name} <span className="ui-badge">{member.position}</span></h3>
                                {member.email && <p>{member.email}</p>}
                                {member.interests && <p><strong>관심 분야</strong> {member.interests}</p>}
                                {member.githubUrl && (
                                    <a className="ui-link" href={member.githubUrl} target="_blank" rel="noreferrer">
                                        <FaGithub /> GitHub
                                    </a>
                                )}
                                {member.bio && <p className="profile_bio">{member.bio}</p>}
                                {!member.isVisible && <p className="ui-hint">현재 멤버 페이지에 비공개 상태입니다.</p>}
                            </div>
                        </div>
                    ) : (
                        <p className="ui-empty">
                            연결된 멤버 프로필이 없습니다.<br />
                            연구실 멤버라면 관리자에게 계정 연결을 요청하세요.
                        </p>
                    )}
                </article>
            </div>

            <article className="ui-panel">
                <header className="ui-panel_header">
                    <h2>내 프로젝트 <span className="ui-count">{projects.length}</span></h2>
                    <Link to="/projects/new" className="ui-btn ui-btn--sm"><FaPlus /> 프로젝트 등록</Link>
                </header>
                {projects.length === 0 ? (
                    <p className="ui-empty">작성했거나 참여한 프로젝트가 없습니다.</p>
                ) : (
                    <ul className="profile_projects">
                        {projects.map((p) => (
                            <li key={p.id}>
                                <Link to={`/projects/${p.id}`}>
                                    <span className="profile_projects-icon"><CategoryIcon category={mainCategory(p.categories)} /></span>
                                    <span className="profile_projects-text">
                                        <strong>{p.title}</strong>
                                        <small>
                                            {categoryLabels(p.categories)}
                                            {formatPeriod(p.startDate, p.endDate) && ` · ${formatPeriod(p.startDate, p.endDate)}`}
                                        </small>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </article>

            <MyActivity />

            <MemberEditModal
                open={editing}
                member={member}
                adminMode={isAdmin}
                onClose={() => setEditing(false)}
                onSaved={load}
            />
        </section>
    )
}
