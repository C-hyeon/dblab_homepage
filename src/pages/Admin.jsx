import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FaPen, FaPlus, FaTrash } from 'react-icons/fa'
import { api } from '../api/client'
import { DEFAULT_PHOTO, formatDate } from '../constants/project'
import { ROLES } from '../constants/roles'
import AdminComments from '../components/AdminComments'
import MemberEditModal from '../components/MemberEditModal'
import useAuth from '../hooks/useAuth'
import useTitle from '../hooks/useTitle'
import '../styles/admin.scss'

const TABS = [
    { key: 'users', label: '회원 관리' },
    { key: 'members', label: '멤버 관리' },
    { key: 'comments', label: '댓글 관리' },
]

export default function Admin() {
    useTitle('ADMIN | DATABASE LAB')
    const { user: me, refresh: refreshMe } = useAuth()
    const [params, setParams] = useSearchParams()
    const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'users'

    const [users, setUsers] = useState([])
    const [members, setMembers] = useState([])
    const [commentTotal, setCommentTotal] = useState(null)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [editing, setEditing] = useState(null) // member 객체, {} = 새 멤버

    const load = useCallback(async () => {
        try {
            const [u, m] = await Promise.all([api('/admin/users'), api('/members?all=1')])
            setUsers(u.users)
            setMembers(m.members)
        } catch (err) {
            setError(err.message)
        }
    }, [])

    const loadCommentTotal = useCallback(() => {
        api('/admin/comments?limit=1').then((r) => setCommentTotal(r.total)).catch(() => {})
    }, [])

    useEffect(() => {
        load()
        loadCommentTotal()
    }, [load, loadCommentTotal])

    const counts = { users: users.length, members: members.length, comments: commentTotal ?? '' }

    /** 공통 실행 래퍼: 성공 시 목록 갱신 + 알림, 실패 시 에러 표시 */
    async function act(fn, message) {
        setError('')
        setNotice('')
        try {
            await fn()
            await load()
            setNotice(message)
        } catch (err) {
            setError(err.message)
        }
    }

    const changeRole = (u, role) =>
        act(() => api(`/admin/users/${u.id}/role`, { method: 'PATCH', body: { role } }), `${u.name}님의 권한을 변경했습니다.`)

    const deleteUser = (u) => {
        if (!window.confirm(`${u.name}(${u.email}) 회원을 삭제하시겠습니까?\n연결된 멤버 프로필과 프로젝트는 유지됩니다.`)) return
        act(() => api(`/admin/users/${u.id}`, { method: 'DELETE' }), '회원을 삭제했습니다.')
    }

    const linkUser = (m, userId) =>
        act(async () => {
            await api(`/members/${m.id}`, { method: 'PATCH', body: { userId: userId ? Number(userId) : null } })
            await refreshMe() // 내 계정 연결이 바뀌었을 수 있음
        }, `${m.name} 멤버의 계정 연결을 변경했습니다.`)

    const toggleVisible = (m) =>
        act(() => api(`/members/${m.id}`, { method: 'PATCH', body: { isVisible: !m.isVisible } }), `${m.name} 멤버를 ${m.isVisible ? '비공개' : '공개'}로 변경했습니다.`)

    const deleteMember = (m) => {
        if (!window.confirm(`${m.name} 멤버를 삭제하시겠습니까?\n프로젝트 참여 기록도 함께 삭제됩니다.`)) return
        act(() => api(`/members/${m.id}`, { method: 'DELETE' }), '멤버를 삭제했습니다.')
    }

    return (
        <section className="admin">
            <h1>관리자 페이지</h1>

            <div className="admin_tabs" role="tablist">
                {TABS.map((t) => (
                    <button
                        type="button"
                        role="tab"
                        key={t.key}
                        aria-selected={tab === t.key}
                        className={`ui-chip${tab === t.key ? ' ui-chip--active' : ''}`}
                        onClick={() => setParams({ tab: t.key })}
                    >
                        {t.label}
                        <span className="admin_tab-count">{counts[t.key]}</span>
                    </button>
                ))}
            </div>

            {error && <p className="ui-error admin_alert">{error}</p>}
            {notice && <p className="ui-success admin_alert">{notice}</p>}

            {tab === 'comments' ? (
                <AdminComments onChange={loadCommentTotal} />
            ) : tab === 'users' ? (
                <div className="ui-panel admin_panel">
                    <ul className="admin_roles">
                        {ROLES.map((r) => (
                            <li key={r.value}><strong>{r.label}</strong> {r.desc}</li>
                        ))}
                    </ul>
                    <p className="ui-hint">회원가입하면 방문자로 시작합니다. 랩원이 가입했다면 권한을 랩원으로 바꿔주세요.</p>
                    <div className="admin_table-wrap">
                        <table className="admin_table">
                            <thead>
                                <tr>
                                    <th>이름</th>
                                    <th>이메일</th>
                                    <th>권한</th>
                                    <th>연결된 멤버</th>
                                    <th>가입일</th>
                                    <th aria-label="관리" />
                                </tr>
                            </thead>
                            <tbody>
                                {users.map((u) => (
                                    <tr key={u.id}>
                                        <td>{u.name}{u.id === me.id && <span className="ui-badge admin_me">나</span>}</td>
                                        <td>
                                            {u.email}
                                            {u.mustChangePassword && <span className="ui-badge admin_badge-warn" title="아직 초기 비밀번호를 바꾸지 않았습니다">초기 비밀번호</span>}
                                        </td>
                                        <td>
                                            <select
                                                className="ui-input ui-input--sm"
                                                value={u.role}
                                                disabled={u.id === me.id}
                                                onChange={(e) => changeRole(u, e.target.value)}
                                            >
                                                {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                                            </select>
                                        </td>
                                        <td>{u.memberName ?? <span className="ui-hint">-</span>}</td>
                                        <td>{formatDate(u.createdAt)}</td>
                                        <td className="admin_cell-actions">
                                            {u.id !== me.id && (
                                                <button type="button" className="ui-icon-btn ui-icon-btn--danger" aria-label="회원 삭제" onClick={() => deleteUser(u)}>
                                                    <FaTrash />
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                <div className="ui-panel admin_panel">
                    <div className="admin_panel-head">
                        <p className="ui-hint">회원 계정을 멤버에 연결하면 해당 회원이 멤버 페이지에서 자기 정보를 수정할 수 있습니다.</p>
                        <button type="button" className="ui-btn ui-btn--sm" onClick={() => setEditing({})}>
                            <FaPlus /> 멤버 추가
                        </button>
                    </div>
                    <div className="admin_table-wrap">
                        <table className="admin_table">
                            <thead>
                                <tr>
                                    <th>순서</th>
                                    <th>멤버</th>
                                    <th>직책</th>
                                    <th>연결 계정</th>
                                    <th>공개</th>
                                    <th>프로젝트</th>
                                    <th aria-label="관리" />
                                </tr>
                            </thead>
                            <tbody>
                                {members.map((m) => (
                                    <tr key={m.id} className={m.isVisible ? '' : 'is-hidden'}>
                                        <td>{m.sortOrder}</td>
                                        <td>
                                            <span className="admin_member">
                                                <img src={m.photo || DEFAULT_PHOTO} alt="" />
                                                <span>
                                                    {m.name}
                                                    {m.email && <small>{m.email}</small>}
                                                </span>
                                            </span>
                                        </td>
                                        <td>{m.position}</td>
                                        <td>
                                            <select
                                                className="ui-input ui-input--sm"
                                                value={m.userId ?? ''}
                                                onChange={(e) => linkUser(m, e.target.value)}
                                            >
                                                <option value="">연결 안 함</option>
                                                {users
                                                    .filter((u) => !u.memberId || u.memberId === m.id)
                                                    .map((u) => (
                                                        <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                                                    ))}
                                            </select>
                                        </td>
                                        <td>
                                            <input
                                                type="checkbox"
                                                checked={m.isVisible}
                                                onChange={() => toggleVisible(m)}
                                                aria-label={`${m.name} 공개 여부`}
                                            />
                                        </td>
                                        <td>{m.projectCount}</td>
                                        <td className="admin_cell-actions">
                                            <button type="button" className="ui-icon-btn" aria-label="멤버 수정" onClick={() => setEditing(m)}>
                                                <FaPen />
                                            </button>
                                            <button type="button" className="ui-icon-btn ui-icon-btn--danger" aria-label="멤버 삭제" onClick={() => deleteMember(m)}>
                                                <FaTrash />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            <MemberEditModal
                open={Boolean(editing)}
                member={editing}
                adminMode
                onClose={() => setEditing(null)}
                onSaved={load}
            />
        </section>
    )
}
