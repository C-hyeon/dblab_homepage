import { useCallback, useEffect, useId, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { FaRegComment } from 'react-icons/fa'
import { api } from '../api/client'
import { COMMENT_MAX, POST_TYPES, formatDateTime } from '../constants/posts'
import { DEFAULT_PHOTO } from '../constants/project'
import useAuth from '../hooks/useAuth'
import '../styles/comments.scss'

/**
 * 게시글 댓글·대댓글 (공지사항·프로젝트·갤러리 공통)
 * - 누구나 읽을 수 있고, 작성은 로그인한 회원만 가능합니다.
 * - 수정·삭제는 작성자 본인과 관리자만 (서버가 canEdit/canDelete 로 알려줍니다)
 * - 대댓글이 달린 댓글을 지우면 '삭제된 댓글입니다.' 로 남습니다.
 */
export default function Comments({ type, postId }) {
    const { user, loading: authLoading } = useAuth()
    const location = useLocation()
    const [data, setData] = useState(null)        // { comments, total }
    const [error, setError] = useState('')
    const [replyTo, setReplyTo] = useState(null)  // 답글 입력창을 연 댓글 id
    const [editing, setEditing] = useState(null)  // 수정 중인 댓글 id
    const base = `${POST_TYPES[type].api}/${postId}/comments`
    const titleId = useId()

    const load = useCallback(async (signal) => {
        try {
            setData(await api(base, { signal }))
            setError('')
        } catch (err) {
            if (err.name !== 'AbortError') setError(err.message)
        }
    }, [base])

    // 로그인 상태가 바뀌면 수정·삭제 권한이 달라지므로 다시 불러옵니다.
    useEffect(() => {
        if (authLoading) return
        const ctrl = new AbortController()
        setReplyTo(null)
        setEditing(null)
        load(ctrl.signal)
        return () => ctrl.abort()
    }, [load, user?.id, authLoading])

    async function create(content, parentId = null) {
        await api(base, { method: 'POST', body: { content, parentId } })
        if (parentId) setReplyTo(null)
        await load()
    }

    async function update(id, content) {
        await api(`/comments/${id}`, { method: 'PATCH', body: { content } })
        setEditing(null)
        await load()
    }

    async function remove(comment) {
        if (!window.confirm('댓글을 삭제하시겠습니까?')) return
        try {
            await api(`/comments/${comment.id}`, { method: 'DELETE' })
            if (replyTo === comment.id) setReplyTo(null)
            await load()
        } catch (err) {
            window.alert(err.message)
        }
    }

    const itemProps = (comment) => ({
        comment,
        editing: editing === comment.id,
        onEdit: () => setEditing(comment.id),
        onCancelEdit: () => setEditing(null),
        onUpdate: (content) => update(comment.id, content),
        onDelete: () => remove(comment),
    })

    return (
        <section className="comments" aria-labelledby={titleId}>
            <h2 id={titleId} className="comments_title">
                <FaRegComment aria-hidden="true" /> 댓글 <span className="ui-count">{data?.total ?? 0}</span>
            </h2>

            {error && <p className="ui-error">{error}</p>}

            {data && (data.comments.length === 0 ? (
                <p className="comments_empty">{user ? '첫 댓글을 남겨보세요.' : '아직 댓글이 없습니다.'}</p>
            ) : (
                <ul className="comments_list">
                    {data.comments.map((c) => (
                        <li key={c.id} className="comments_thread">
                            <CommentItem
                                {...itemProps(c)}
                                onReply={user && !c.isDeleted ? () => setReplyTo(replyTo === c.id ? null : c.id) : null}
                                replying={replyTo === c.id}
                            />
                            {(c.replies.length > 0 || replyTo === c.id) && (
                                <ul className="comments_replies">
                                    {c.replies.map((r) => (
                                        <li key={r.id}>
                                            <CommentItem {...itemProps(r)} reply />
                                        </li>
                                    ))}
                                    {replyTo === c.id && (
                                        <li className="comments_reply-form">
                                            <CommentForm
                                                autoFocus
                                                placeholder={`${c.author?.name ?? '탈퇴한 회원'}님에게 답글 남기기`}
                                                submitLabel="답글 등록"
                                                onSubmit={(content) => create(content, c.id)}
                                                onCancel={() => setReplyTo(null)}
                                            />
                                        </li>
                                    )}
                                </ul>
                            )}
                        </li>
                    ))}
                </ul>
            ))}

            {user ? (
                <CommentForm placeholder="댓글을 입력하세요." submitLabel="등록" onSubmit={(content) => create(content)} />
            ) : (
                <p className="comments_login">
                    댓글을 작성하려면 <Link to="/login" state={{ from: location }} className="ui-link">로그인</Link>이 필요합니다.
                </p>
            )}
        </section>
    )
}

function CommentItem({ comment: c, reply = false, editing, replying, onReply, onEdit, onCancelEdit, onUpdate, onDelete }) {
    if (c.isDeleted) {
        return (
            <article className="comment comment--deleted">
                <p className="comment_deleted">삭제된 댓글입니다.</p>
            </article>
        )
    }

    const name = c.author?.name ?? '탈퇴한 회원'
    const badge = c.author?.role === 'admin' ? '관리자' : c.author?.position

    return (
        <article className={`comment${reply ? ' comment--reply' : ''}`}>
            {reply && <span className="comment_reply-mark" aria-hidden="true" />}
            <img className="comment_avatar" src={c.author?.photo || DEFAULT_PHOTO} alt="" />
            <div className="comment_body">
                <header className="comment_head">
                    <strong className={`comment_name${c.author ? '' : ' is-left'}`}>{name}</strong>
                    {badge && <span className={`ui-badge${c.author.role === 'admin' ? ' ui-badge--admin' : ''}`}>{badge}</span>}
                    {c.isPostAuthor && <span className="comment_writer">작성자</span>}
                    <time className="comment_date" dateTime={c.createdAt}>{formatDateTime(c.createdAt)}</time>
                    {c.editedAt && <span className="comment_edited" title={`${formatDateTime(c.editedAt)} 수정`}>(수정됨)</span>}
                </header>

                {editing ? (
                    <CommentForm initial={c.content} submitLabel="저장" autoFocus onSubmit={onUpdate} onCancel={onCancelEdit} />
                ) : (
                    <>
                        <p className="comment_content">{c.content}</p>
                        {(onReply || c.canEdit || c.canDelete) && (
                            <div className="comment_actions">
                                {onReply && (
                                    <button type="button" onClick={onReply} aria-expanded={replying}>
                                        {replying ? '답글 취소' : '답글'}
                                    </button>
                                )}
                                {c.canEdit && <button type="button" onClick={onEdit}>수정</button>}
                                {c.canDelete && <button type="button" className="is-danger" onClick={onDelete}>삭제</button>}
                            </div>
                        )}
                    </>
                )}
            </div>
        </article>
    )
}

/** 댓글 입력창 (새 댓글·답글·수정 공통). Ctrl/⌘ + Enter 로 등록 */
function CommentForm({ initial = '', placeholder = '', submitLabel, autoFocus = false, onSubmit, onCancel }) {
    const [content, setContent] = useState(initial)
    const [pending, setPending] = useState(false)
    const [error, setError] = useState('')
    const trimmed = content.trim()
    const unchanged = trimmed === initial.trim()

    async function submit(e) {
        e?.preventDefault()
        if (!trimmed || unchanged || pending) return
        setPending(true)
        setError('')
        try {
            await onSubmit(trimmed)
            setContent('')
        } catch (err) {
            setError(err.message)
        } finally {
            setPending(false)
        }
    }

    return (
        <form className="comment-form" onSubmit={submit}>
            <textarea
                className="ui-input comment-form_input"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e)
                    if (e.key === 'Escape' && onCancel) onCancel()
                }}
                placeholder={placeholder}
                maxLength={COMMENT_MAX}
                rows={3}
                autoFocus={autoFocus}
                aria-label={placeholder || '댓글 내용'}
            />
            {error && <p className="ui-error">{error}</p>}
            <div className="comment-form_foot">
                <span className="ui-hint">{content.length} / {COMMENT_MAX}</span>
                <div className="comment-form_buttons">
                    {onCancel && (
                        <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={onCancel} disabled={pending}>취소</button>
                    )}
                    <button type="submit" className="ui-btn ui-btn--sm" disabled={!trimmed || unchanged || pending}>
                        {pending ? '저장 중…' : submitLabel}
                    </button>
                </div>
            </div>
        </form>
    )
}
