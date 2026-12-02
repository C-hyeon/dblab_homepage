import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import useAuth from '../hooks/useAuth'
import useTitle from '../hooks/useTitle'
import '../styles/profile.scss'

export default function ProfileEdit() {
    useTitle('EDIT PROFILE | DATABASE LAB')
    const { user, setUser } = useAuth()
    const navigate = useNavigate()

    return (
        <section className="profile profile--narrow">
            <div className="profile_heading">
                <h1>회원정보 수정</h1>
                <Link to="/profile" className="ui-link">← 프로필로</Link>
            </div>

            {user.mustChangePassword && (
                <p className="ui-error profile_notice">
                    초기 비밀번호를 사용 중입니다. 아래에서 비밀번호를 변경해야 글 작성·수정 기능을 이용할 수 있습니다.
                </p>
            )}
            <BasicInfoForm user={user} onSaved={setUser} />
            <PasswordForm onChanged={setUser} />
            <WithdrawForm
                onDone={() => {
                    navigate('/', { replace: true })
                    setUser(null)
                }}
            />
        </section>
    )
}

function useSubmit() {
    const [state, setState] = useState({ saving: false, error: '', message: '' })
    async function run(fn, successMessage) {
        setState({ saving: true, error: '', message: '' })
        try {
            await fn()
            setState({ saving: false, error: '', message: successMessage })
            return true
        } catch (err) {
            setState({ saving: false, error: err.message, message: '' })
            return false
        }
    }
    return [state, run]
}

function BasicInfoForm({ user, onSaved }) {
    const [name, setName] = useState(user.name)
    const [state, run] = useSubmit()

    function handleSubmit(e) {
        e.preventDefault()
        run(async () => {
            const { user: updated } = await api('/users/me', { method: 'PATCH', body: { name } })
            onSaved(updated)
        }, '저장되었습니다.')
    }

    return (
        <form className="ui-panel ui-form" onSubmit={handleSubmit}>
            <h2>기본 정보</h2>
            <label className="ui-field">
                <span className="ui-label">이메일 (로그인 ID)</span>
                <input className="ui-input" value={user.email} disabled />
            </label>
            <label className="ui-field">
                <span className="ui-label">이름</span>
                <input className="ui-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={50} required />
            </label>
            <p className="ui-hint">
                멤버 페이지에 표시되는 정보(사진, 소개 등)는 프로필의 <strong>멤버 정보 수정</strong>에서 변경할 수 있습니다.
            </p>
            {state.error && <p className="ui-error">{state.error}</p>}
            {state.message && <p className="ui-success">{state.message}</p>}
            <div className="ui-form_actions">
                <button type="submit" className="ui-btn" disabled={state.saving}>저장</button>
            </div>
        </form>
    )
}

function PasswordForm({ onChanged }) {
    const empty = { currentPassword: '', newPassword: '', confirm: '' }
    const [form, setForm] = useState(empty)
    const [state, run] = useSubmit()
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

    async function handleSubmit(e) {
        e.preventDefault()
        const ok = await run(async () => {
            if (form.newPassword !== form.confirm) throw new Error('새 비밀번호가 일치하지 않습니다.')
            const { user } = await api('/users/me/password', {
                method: 'PATCH',
                body: { currentPassword: form.currentPassword, newPassword: form.newPassword },
            })
            onChanged(user)
        }, '비밀번호가 변경되었습니다.')
        if (ok) setForm(empty)
    }

    return (
        <form className="ui-panel ui-form" id="password" onSubmit={handleSubmit}>
            <h2>비밀번호 변경</h2>
            <label className="ui-field">
                <span className="ui-label">현재 비밀번호</span>
                <input className="ui-input" type="password" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} required />
            </label>
            <div className="ui-form_row">
                <label className="ui-field">
                    <span className="ui-label">새 비밀번호</span>
                    <input className="ui-input" type="password" autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} minLength={8} maxLength={72} required />
                </label>
                <label className="ui-field">
                    <span className="ui-label">새 비밀번호 확인</span>
                    <input className="ui-input" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} required />
                </label>
            </div>
            <small className="ui-hint">영문과 숫자를 포함해 8자 이상</small>
            {state.error && <p className="ui-error">{state.error}</p>}
            {state.message && <p className="ui-success">{state.message}</p>}
            <div className="ui-form_actions">
                <button type="submit" className="ui-btn" disabled={state.saving}>변경</button>
            </div>
        </form>
    )
}

function WithdrawForm({ onDone }) {
    const [password, setPassword] = useState('')
    const [state, run] = useSubmit()

    async function handleSubmit(e) {
        e.preventDefault()
        if (!window.confirm('정말 탈퇴하시겠습니까? 계정은 복구할 수 없습니다.')) return
        const ok = await run(() => api('/users/me', { method: 'DELETE', body: { password } }), '')
        if (ok) onDone()
    }

    return (
        <form className="ui-panel ui-form ui-panel--danger" onSubmit={handleSubmit}>
            <h2>회원 탈퇴</h2>
            <p className="ui-hint">탈퇴해도 멤버 프로필과 등록한 프로젝트는 연구실 기록으로 남습니다.</p>
            <label className="ui-field">
                <span className="ui-label">비밀번호 확인</span>
                <input className="ui-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </label>
            {state.error && <p className="ui-error">{state.error}</p>}
            <div className="ui-form_actions">
                <button type="submit" className="ui-btn ui-btn--danger" disabled={state.saving}>탈퇴하기</button>
            </div>
        </form>
    )
}
