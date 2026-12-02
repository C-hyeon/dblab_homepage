import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import useAuth from '../hooks/useAuth'
import useTitle from '../hooks/useTitle'
import '../styles/notice.scss'

/** 공지사항 작성(/notices/new) · 수정(/notices/:id/edit) — 랩원 이상. 수정은 본인 글(관리자는 모든 글), 상단 고정은 관리자만 */
export default function NoticeEditor() {
    const { id } = useParams()
    const isEdit = Boolean(id)
    useTitle(isEdit ? 'EDIT NOTICE | DATABASE LAB' : 'NEW NOTICE | DATABASE LAB')
    const navigate = useNavigate()
    const { isAdmin } = useAuth()

    const [form, setForm] = useState(isEdit ? null : { title: '', content: '', isPinned: false })
    const [loadError, setLoadError] = useState('')
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        if (!isEdit) return
        const ctrl = new AbortController()
        api(`/notices/${id}`, { signal: ctrl.signal })
            .then(({ notice }) => {
                if (!notice.canEdit) throw new Error('본인이 작성한 글만 수정할 수 있습니다.')
                setForm({ title: notice.title, content: notice.content, isPinned: notice.isPinned })
            })
            .catch((err) => err.name !== 'AbortError' && setLoadError(err.message))
        return () => ctrl.abort()
    }, [id, isEdit])

    if (loadError) {
        return (
            <section className="notice">
                <p className="ui-status ui-status--error">{loadError}</p>
                <Link className="ui-link" to="/notices">← 목록으로</Link>
            </section>
        )
    }
    if (!form) return <p className="ui-status">불러오는 중…</p>

    async function handleSubmit(e) {
        e.preventDefault()
        setError('')
        setSaving(true)
        try {
            const { notice } = isEdit
                ? await api(`/notices/${id}`, { method: 'PUT', body: form })
                : await api('/notices', { method: 'POST', body: form })
            navigate(`/notices/${notice.id}`, { replace: true })
        } catch (err) {
            setError(err.message)
            setSaving(false)
        }
    }

    return (
        <section className="notice notice--narrow">
            <h1>{isEdit ? '공지사항 수정' : '공지사항 작성'}</h1>
            <form className="ui-panel ui-form" onSubmit={handleSubmit}>
                <label className="ui-field">
                    <span className="ui-label">제목 *</span>
                    <input
                        className="ui-input"
                        value={form.title}
                        onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                        maxLength={200}
                        required
                    />
                </label>
                {isAdmin && (
                    <label className="ui-field ui-field--check">
                        <input
                            type="checkbox"
                            checked={form.isPinned}
                            onChange={(e) => setForm((f) => ({ ...f, isPinned: e.target.checked }))}
                        />
                        <span>목록 상단에 고정</span>
                    </label>
                )}
                <label className="ui-field">
                    <span className="ui-label">내용 *</span>
                    <textarea
                        className="ui-input notice_textarea"
                        rows={16}
                        value={form.content}
                        onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                        required
                    />
                </label>

                {error && <p className="ui-error">{error}</p>}

                <div className="ui-form_actions">
                    <button type="button" className="ui-btn ui-btn--ghost" onClick={() => navigate(-1)}>취소</button>
                    <button type="submit" className="ui-btn" disabled={saving}>{saving ? '저장 중…' : isEdit ? '수정 완료' : '등록'}</button>
                </div>
            </form>
        </section>
    )
}
