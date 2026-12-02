import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FaPen } from 'react-icons/fa'
import professor from '../data/professor.json'
import { api } from '../api/client'
import { DEFAULT_PHOTO } from '../constants/project'
import MemberDetailModal from '../components/MemberDetailModal'
import MemberEditModal from '../components/MemberEditModal'
import useAuth from '../hooks/useAuth'
import useTitle from '../hooks/useTitle'
import '../styles/member.scss'

const ALUMNI = '졸업생'

export default function Members() {
    useTitle('MEMBER | DATABASE LAB')
    const { user, isAdmin, isMember } = useAuth()

    const [members, setMembers] = useState([])
    const [status, setStatus] = useState('loading') // loading | ready | error
    const [error, setError] = useState('')
    const [selectedId, setSelectedId] = useState(null)
    const [editing, setEditing] = useState(null)

    const load = useCallback(async () => {
        try {
            const { members } = await api('/members')
            setMembers(members)
            setStatus('ready')
        } catch (err) {
            setError(err.message)
            setStatus('error')
        }
    }, [])

    useEffect(() => {
        load()
    }, [load])

    // 관리자는 모든 멤버, 랩원은 본인 멤버 정보만 수정 (방문자는 불가)
    const canEdit = (m) => isAdmin || (isMember && m.userId === user.id)
    const myMember = user ? members.find((m) => m.userId === user.id) : null
    const current = members.filter((m) => m.position !== ALUMNI)
    const alumni = members.filter((m) => m.position === ALUMNI)

    function renderCard(m) {
        return (
            <article
                className={`card member-card${user && m.userId === user.id ? ' member-card--me' : ''}`}
                key={m.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedId(m.id)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSelectedId(m.id))}
            >
                {user && m.userId === user.id && <span className="member-card_me">ME</span>}
                {canEdit(m) && (
                    <button
                        type="button"
                        className="member-card_edit"
                        aria-label={`${m.name} 정보 수정`}
                        onClick={(e) => {
                            e.stopPropagation()
                            openEdit(m)
                        }}
                        onKeyDown={(e) => e.stopPropagation()}
                    >
                        <FaPen />
                    </button>
                )}
                <img src={m.photo || DEFAULT_PHOTO} alt={`${m.name} 사진`} loading="lazy" />
                <h3>{m.name}</h3>
                <p>{m.position}</p>
                {m.email && (
                    <a href={`mailto:${m.email}`} onClick={(e) => e.stopPropagation()}>{m.email}</a>
                )}
                <span className="member-card_projects">프로젝트 {m.projectCount}개</span>
            </article>
        )
    }

    function openEdit(member) {
        setSelectedId(null)
        setEditing(member)
    }

    return (
        <section className="container">
            <h1 id="professor">지도교수</h1>
            <article className="professor-card">
                <div className="professor-box">
                    <img src={professor.photo} alt={`${professor.name} 사진`} loading="lazy" />
                    <h2>{professor.name}</h2>
                </div>

                <dl className="professor-info">
                    <dt>전공</dt>
                    <dd>{professor.major}</dd>

                    <dt>소속 학회</dt>
                    <dd>
                        <ul>{professor.affiliation?.map((org, idx) => (<li key={idx}>{org}</li>))}</ul>
                    </dd>

                    <dt>연구 분야</dt>
                    <dd>{professor.research}</dd>

                    <dt>학력 사항</dt>
                    <dd>
                        <ul>{professor.education?.map((edu, idx) => (<li key={idx}>{edu}</li>))}</ul>
                    </dd>

                    <dt>이메일</dt>
                    <dd><a href={`mailto:${professor.email}`}>{professor.email}</a></dd>
                </dl>
            </article>

            <div className="member-heading" id="members">
                <h1>멤버</h1>
                <div className="member-heading_actions">
                    {myMember && (
                        <button type="button" className="ui-btn ui-btn--sm" onClick={() => openEdit(myMember)}>
                            <FaPen /> 내 멤버 정보 수정
                        </button>
                    )}
                    {isAdmin && <Link to="/admin?tab=members" className="ui-btn ui-btn--ghost ui-btn--sm">멤버 관리</Link>}
                </div>
            </div>
            <p className="member-hint">멤버를 클릭하면 참여한 프로젝트를 볼 수 있습니다.</p>

            {status === 'loading' && <p className="ui-status">불러오는 중…</p>}
            {status === 'error' && <p className="ui-status ui-status--error">{error}</p>}

            <div className="cards">
                {current.map(renderCard)}
            </div>
            {status === 'ready' && current.length === 0 && <p className="ui-empty">등록된 멤버가 없습니다.</p>}

            <h1 id="alumni" className="member-alumni-title">졸업생</h1>
            {status === 'ready' && alumni.length === 0 ? (
                <p className="ui-empty">아직 등록된 졸업생이 없습니다.</p>
            ) : (
                <div className="cards">
                    {alumni.map(renderCard)}
                </div>
            )}

            <MemberDetailModal
                memberId={selectedId}
                onClose={() => setSelectedId(null)}
                canEdit={Boolean(selectedId) && canEdit(members.find((m) => m.id === selectedId) ?? {})}
                onEdit={openEdit}
            />
            <MemberEditModal
                open={Boolean(editing)}
                member={editing}
                adminMode={isAdmin}
                onClose={() => setEditing(null)}
                onSaved={load}
            />
        </section>
    )
}
