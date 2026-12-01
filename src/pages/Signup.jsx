import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import useTitle from '../hooks/useTitle'
import '../styles/auth.scss'

export default function Signup() {
    useTitle('SIGN UP | DATABASE LAB')
    const { user, signup } = useAuth()
    const navigate = useNavigate()

    const [form, setForm] = useState({ name: '', email: '', password: '', passwordConfirm: '' })
    const [error, setError] = useState('')
    const [submitting, setSubmitting] = useState(false)

    if (user && !submitting) return <Navigate to="/profile" replace />

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

    async function handleSubmit(e) {
        e.preventDefault()
        setError('')
        if (form.password !== form.passwordConfirm) {
            setError('비밀번호가 일치하지 않습니다.')
            return
        }
        setSubmitting(true)
        try {
            await signup({ name: form.name, email: form.email, password: form.password })
            navigate('/profile', { replace: true })
        } catch (err) {
            setError(err.message)
            setSubmitting(false)
        }
    }

    return (
        <section className="auth">
            <div className="auth_card">
                <img className="auth_logo" src="/DBLABlogo.png" alt="" />
                <h1 className="auth_title">회원가입</h1>
                <p className="auth_desc">
                    연구실 멤버로 등록된 이메일로 가입하면 멤버 정보가 자동으로 연결됩니다.
                </p>

                <form className="ui-form" onSubmit={handleSubmit}>
                    <label className="ui-field">
                        <span className="ui-label">이름</span>
                        <input className="ui-input" autoComplete="name" value={form.name} onChange={set('name')} maxLength={50} required autoFocus />
                    </label>
                    <label className="ui-field">
                        <span className="ui-label">이메일</span>
                        <input className="ui-input" type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
                    </label>
                    <label className="ui-field">
                        <span className="ui-label">비밀번호</span>
                        <input
                            className="ui-input"
                            type="password"
                            autoComplete="new-password"
                            value={form.password}
                            onChange={set('password')}
                            minLength={8}
                            maxLength={72}
                            required
                        />
                        <small className="ui-hint">영문과 숫자를 포함해 8자 이상</small>
                    </label>
                    <label className="ui-field">
                        <span className="ui-label">비밀번호 확인</span>
                        <input
                            className="ui-input"
                            type="password"
                            autoComplete="new-password"
                            value={form.passwordConfirm}
                            onChange={set('passwordConfirm')}
                            required
                        />
                    </label>

                    {error && <p className="ui-error">{error}</p>}

                    <button type="submit" className="ui-btn ui-btn--block" disabled={submitting}>
                        {submitting ? '가입 중…' : '회원가입'}
                    </button>
                </form>

                <p className="auth_switch">
                    이미 계정이 있나요? <Link to="/login">로그인</Link>
                </p>
            </div>
        </section>
    )
}
