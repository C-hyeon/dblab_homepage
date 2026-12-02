import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import useTitle from '../hooks/useTitle'
import '../styles/auth.scss'

export default function Login() {
    useTitle('LOGIN | DATABASE LAB')
    const { user, login } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()
    const from = location.state?.from?.pathname || '/'

    const [form, setForm] = useState({ email: '', password: '' })
    const [error, setError] = useState('')
    const [submitting, setSubmitting] = useState(false)

    if (user && !submitting) return <Navigate to={from} replace />

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

    async function handleSubmit(e) {
        e.preventDefault()
        setError('')
        setSubmitting(true)
        try {
            const user = await login(form.email, form.password)
            // 초기 비밀번호 계정은 비밀번호 변경 화면으로 먼저 이동
            navigate(user.mustChangePassword ? '/profile/edit#password' : from, { replace: true })
        } catch (err) {
            setError(err.message)
            setSubmitting(false)
        }
    }

    return (
        <section className="auth">
            <div className="auth_card">
                <img className="auth_logo" src="/DBLABlogo.png" alt="" />
                <h1 className="auth_title">로그인</h1>
                <p className="auth_desc">데이터베이스 연구실 계정으로 로그인하세요.</p>

                <form className="ui-form" onSubmit={handleSubmit}>
                    <label className="ui-field">
                        <span className="ui-label">이메일</span>
                        <input className="ui-input" type="email" autoComplete="email" value={form.email} onChange={set('email')} required autoFocus />
                    </label>
                    <label className="ui-field">
                        <span className="ui-label">비밀번호</span>
                        <input className="ui-input" type="password" autoComplete="current-password" value={form.password} onChange={set('password')} required />
                    </label>

                    {error && <p className="ui-error">{error}</p>}

                    <button type="submit" className="ui-btn ui-btn--block" disabled={submitting}>
                        {submitting ? '로그인 중…' : '로그인'}
                    </button>
                </form>

                <p className="auth_switch">
                    아직 계정이 없나요? <Link to="/signup" state={location.state}>회원가입</Link>
                </p>
            </div>
        </section>
    )
}
