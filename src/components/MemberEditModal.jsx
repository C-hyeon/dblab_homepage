import { useState } from 'react'
import { api } from '../api/client'
import { DEFAULT_PHOTO, POSITIONS } from '../constants/project'
import ImageField from './ImageField'
import Modal from './Modal'

/**
 * 멤버 정보 수정/추가 모달
 * - member 가 없으면 추가 모드 (관리자)
 * - adminMode 면 직책·정렬 순서·공개 여부까지 수정할 수 있습니다.
 */
export default function MemberEditModal({ open, member, adminMode = false, onClose, onSaved }) {
    const isNew = !member?.id
    return (
        <Modal open={open} onClose={onClose} title={isNew ? '멤버 추가' : '멤버 정보 수정'}>
            <MemberForm member={member} isNew={isNew} adminMode={adminMode} onClose={onClose} onSaved={onSaved} />
        </Modal>
    )
}

function MemberForm({ member, isNew, adminMode, onClose, onSaved }) {
    const [form, setForm] = useState(() => ({
        name: member?.name ?? '',
        email: member?.email ?? '',
        photo: member?.photo ?? '',
        bio: member?.bio ?? '',
        interests: member?.interests ?? '',
        githubUrl: member?.githubUrl ?? '',
        position: member?.position ?? '랩원',
        sortOrder: member?.sortOrder ?? '',
        isVisible: member?.isVisible ?? true,
    }))
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

    async function handleSubmit(e) {
        e.preventDefault()
        setError('')
        setSaving(true)

        const body = {
            name: form.name,
            email: form.email,
            photo: form.photo,
            bio: form.bio,
            interests: form.interests,
            githubUrl: form.githubUrl,
        }
        if (adminMode) {
            body.position = form.position
            body.isVisible = form.isVisible
            if (form.sortOrder !== '') body.sortOrder = Number(form.sortOrder)
        }

        try {
            const { member: saved } = isNew
                ? await api('/members', { method: 'POST', body })
                : await api(`/members/${member.id}`, { method: 'PATCH', body })
            onSaved?.(saved)
            onClose()
        } catch (err) {
            setError(err.message)
        } finally {
            setSaving(false)
        }
    }

    return (
        <form className="ui-form" onSubmit={handleSubmit}>
            <ImageField
                label="사진"
                value={form.photo}
                fallback={DEFAULT_PHOTO}
                shape="round"
                purpose="profile"
                onChange={(url) => setForm((f) => ({ ...f, photo: url }))}
            />

            <div className="ui-form_row">
                <label className="ui-field">
                    <span className="ui-label">이름 *</span>
                    <input className="ui-input" value={form.name} onChange={set('name')} maxLength={50} required />
                </label>
                {adminMode ? (
                    <label className="ui-field">
                        <span className="ui-label">직책 *</span>
                        <input
                            className="ui-input"
                            list="member-positions"
                            value={form.position}
                            onChange={set('position')}
                            maxLength={30}
                            required
                        />
                        <datalist id="member-positions">
                            {POSITIONS.map((p) => <option key={p} value={p} />)}
                        </datalist>
                    </label>
                ) : (
                    <div className="ui-field">
                        <span className="ui-label">직책</span>
                        <p className="ui-readonly">{member?.position} <small className="ui-hint">(관리자만 변경 가능)</small></p>
                    </div>
                )}
            </div>

            <label className="ui-field">
                <span className="ui-label">연락 이메일</span>
                <input className="ui-input" type="email" value={form.email} onChange={set('email')} maxLength={255} />
            </label>

            <label className="ui-field">
                <span className="ui-label">관심 분야</span>
                <input
                    className="ui-input"
                    value={form.interests}
                    onChange={set('interests')}
                    maxLength={255}
                    placeholder="예) 데이터베이스, 웹 개발"
                />
            </label>

            <label className="ui-field">
                <span className="ui-label">GitHub</span>
                <input
                    className="ui-input"
                    type="url"
                    value={form.githubUrl}
                    onChange={set('githubUrl')}
                    placeholder="https://github.com/..."
                />
            </label>

            <label className="ui-field">
                <span className="ui-label">소개</span>
                <textarea className="ui-input" rows={4} value={form.bio} onChange={set('bio')} maxLength={500} />
                <small className="ui-hint ui-hint--right">{form.bio.length} / 500</small>
            </label>

            {adminMode && (
                <div className="ui-form_row">
                    <label className="ui-field">
                        <span className="ui-label">정렬 순서</span>
                        <input className="ui-input" type="number" value={form.sortOrder} onChange={set('sortOrder')} />
                    </label>
                    <label className="ui-field ui-field--check">
                        <input type="checkbox" checked={form.isVisible} onChange={set('isVisible')} />
                        <span>멤버 페이지에 공개</span>
                    </label>
                </div>
            )}

            {error && <p className="ui-error">{error}</p>}

            <div className="ui-form_actions">
                <button type="button" className="ui-btn ui-btn--ghost" onClick={onClose}>취소</button>
                <button type="submit" className="ui-btn" disabled={saving}>{saving ? '저장 중…' : '저장'}</button>
            </div>
        </form>
    )
}
