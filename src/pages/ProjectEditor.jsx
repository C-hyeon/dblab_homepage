import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { CATEGORIES, DEFAULT_PHOTO } from '../constants/project'
import ImageField from '../components/ImageField'
import useAuth from '../hooks/useAuth'
import useTitle from '../hooks/useTitle'
import '../styles/project.scss'

const EMPTY = {
    title: '',
    category: 'web',
    summary: '',
    content: '',
    techStack: '',
    githubUrl: '',
    demoUrl: '',
    thumbnail: '',
    startDate: '',
    endDate: '',
    memberIds: [],
}

/** 프로젝트 등록(/projects/new) · 수정(/projects/:id/edit) */
export default function ProjectEditor() {
    const { id } = useParams()
    const isEdit = Boolean(id)
    useTitle(isEdit ? 'EDIT PROJECT | DATABASE LAB' : 'NEW PROJECT | DATABASE LAB')

    const { user } = useAuth()
    const navigate = useNavigate()

    const [form, setForm] = useState(null)
    const [members, setMembers] = useState([])
    const [loadError, setLoadError] = useState('')
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        let cancelled = false
        async function load() {
            try {
                const [{ members }, projectRes] = await Promise.all([
                    api('/members'),
                    isEdit ? api(`/projects/${id}`) : Promise.resolve(null),
                ])
                if (cancelled) return
                setMembers(members)

                if (!projectRes) {
                    setForm({ ...EMPTY, memberIds: user.memberId ? [user.memberId] : [] })
                    return
                }
                const p = projectRes.project
                if (!p.canEdit) throw new Error('이 프로젝트를 수정할 권한이 없습니다.')
                setForm({
                    title: p.title,
                    category: p.category,
                    summary: p.summary ?? '',
                    content: p.content ?? '',
                    techStack: p.techStack ?? '',
                    githubUrl: p.githubUrl ?? '',
                    demoUrl: p.demoUrl ?? '',
                    thumbnail: p.thumbnail ?? '',
                    startDate: p.startDate ?? '',
                    endDate: p.endDate ?? '',
                    memberIds: p.members.map((m) => m.id),
                })
            } catch (err) {
                if (!cancelled) setLoadError(err.message)
            }
        }
        load()
        return () => {
            cancelled = true
        }
    }, [id, isEdit, user.memberId])

    if (loadError) {
        return (
            <section className="editor">
                <p className="ui-status ui-status--error">{loadError}</p>
                <Link className="ui-link" to="/projects">← 목록으로</Link>
            </section>
        )
    }
    if (!form) return <p className="ui-status">불러오는 중…</p>

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

    function toggleMember(memberId) {
        setForm((f) => ({
            ...f,
            memberIds: f.memberIds.includes(memberId)
                ? f.memberIds.filter((x) => x !== memberId)
                : [...f.memberIds, memberId],
        }))
    }

    async function handleSubmit(e) {
        e.preventDefault()
        setError('')
        setSaving(true)
        try {
            const { project } = isEdit
                ? await api(`/projects/${id}`, { method: 'PUT', body: form })
                : await api('/projects', { method: 'POST', body: form })
            navigate(`/projects/${project.id}`, { replace: true })
        } catch (err) {
            setError(err.message)
            setSaving(false)
        }
    }

    return (
        <section className="editor">
            <h1>{isEdit ? '프로젝트 수정' : '프로젝트 등록'}</h1>

            <form className="ui-panel ui-form" onSubmit={handleSubmit}>
                <div className="ui-form_row ui-form_row--wide">
                    <label className="ui-field">
                        <span className="ui-label">제목 *</span>
                        <input className="ui-input" value={form.title} onChange={set('title')} maxLength={200} required />
                    </label>
                    <label className="ui-field">
                        <span className="ui-label">분류 *</span>
                        <select className="ui-input" value={form.category} onChange={set('category')}>
                            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                        </select>
                    </label>
                </div>

                <label className="ui-field">
                    <span className="ui-label">한 줄 소개</span>
                    <input className="ui-input" value={form.summary} onChange={set('summary')} maxLength={300} placeholder="목록에 보여질 짧은 설명" />
                </label>

                <div className="ui-form_row">
                    <label className="ui-field">
                        <span className="ui-label">시작일</span>
                        <input className="ui-input" type="date" value={form.startDate} onChange={set('startDate')} />
                    </label>
                    <label className="ui-field">
                        <span className="ui-label">종료일</span>
                        <input className="ui-input" type="date" value={form.endDate} onChange={set('endDate')} min={form.startDate || undefined} />
                        <small className="ui-hint">비워두면 '진행 중'으로 표시됩니다.</small>
                    </label>
                </div>

                <label className="ui-field">
                    <span className="ui-label">기술 스택</span>
                    <input className="ui-input" value={form.techStack} onChange={set('techStack')} maxLength={300} placeholder="쉼표로 구분 — 예) React, Node.js, MySQL" />
                </label>

                <div className="ui-form_row">
                    <label className="ui-field">
                        <span className="ui-label">GitHub 주소</span>
                        <input className="ui-input" type="url" value={form.githubUrl} onChange={set('githubUrl')} placeholder="https://github.com/..." />
                    </label>
                    <label className="ui-field">
                        <span className="ui-label">데모 / 배포 주소</span>
                        <input className="ui-input" type="url" value={form.demoUrl} onChange={set('demoUrl')} placeholder="https://..." />
                    </label>
                </div>

                <ImageField
                    label="대표 이미지"
                    value={form.thumbnail}
                    onChange={(url) => setForm((f) => ({ ...f, thumbnail: url }))}
                    shape="wide"
                    purpose="thumbnail"
                />

                <fieldset className="ui-field editor_members">
                    <legend className="ui-label">참여 멤버</legend>
                    <div className="editor_member-list">
                        {members.map((m) => {
                            const checked = form.memberIds.includes(m.id)
                            return (
                                <label key={m.id} className={`editor_member${checked ? ' is-checked' : ''}`}>
                                    <input type="checkbox" checked={checked} onChange={() => toggleMember(m.id)} />
                                    <img src={m.photo || DEFAULT_PHOTO} alt="" />
                                    <span>{m.name}</span>
                                    <small>{m.position}</small>
                                </label>
                            )
                        })}
                    </div>
                    {!isEdit && user.memberId && (
                        <small className="ui-hint">본인은 참여 멤버로 자동 등록됩니다.</small>
                    )}
                </fieldset>

                <label className="ui-field">
                    <span className="ui-label">상세 내용</span>
                    <textarea
                        className="ui-input editor_content"
                        rows={14}
                        value={form.content}
                        onChange={set('content')}
                        placeholder="프로젝트 목적, 주요 기능, 역할 분담, 결과 등을 자유롭게 작성하세요."
                    />
                </label>

                {error && <p className="ui-error">{error}</p>}

                <div className="ui-form_actions">
                    <button type="button" className="ui-btn ui-btn--ghost" onClick={() => navigate(-1)}>취소</button>
                    <button type="submit" className="ui-btn" disabled={saving}>
                        {saving ? '저장 중…' : isEdit ? '수정 완료' : '등록'}
                    </button>
                </div>
            </form>
        </section>
    )
}
