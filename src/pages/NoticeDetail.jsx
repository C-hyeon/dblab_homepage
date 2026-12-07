import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FaChevronDown, FaChevronUp, FaEye, FaThumbtack } from 'react-icons/fa'
import { api } from '../api/client'
import { formatDate } from '../constants/project'
import Comments from '../components/Comments'
import PostReactions from '../components/PostReactions'
import useAuth from '../hooks/useAuth'
import useTitle from '../hooks/useTitle'
import '../styles/notice.scss'

export default function NoticeDetail() {
    const { id } = useParams()
    const navigate = useNavigate()
    const { user, loading: authLoading } = useAuth()
    const [data, setData] = useState(null)
    const [error, setError] = useState('')

    useTitle(data ? `${data.notice.title} | DATABASE LAB` : 'NOTICE | DATABASE LAB')

    // 로그인 확인이 끝난 뒤 조회해야 수정 권한(canEdit)이 정확하고, 조회수도 한 번만 올라갑니다.
    useEffect(() => {
        if (authLoading) return
        const ctrl = new AbortController()
        setData(null)
        setError('')
        api(`/notices/${id}?view=1`, { signal: ctrl.signal })
            .then(setData)
            .catch((err) => err.name !== 'AbortError' && setError(err.message))
        return () => ctrl.abort()
    }, [id, user?.id, authLoading])

    async function handleDelete() {
        if (!window.confirm('이 공지사항을 삭제하시겠습니까?')) return
        try {
            await api(`/notices/${id}`, { method: 'DELETE' })
            navigate('/notices', { replace: true })
        } catch (err) {
            window.alert(err.message)
        }
    }

    if (error) {
        return (
            <section className="notice">
                <p className="ui-status ui-status--error">{error}</p>
                <Link className="ui-link" to="/notices">← 목록으로</Link>
            </section>
        )
    }
    if (!data) return <p className="ui-status">불러오는 중…</p>

    const { notice, prev, next } = data

    return (
        <article className="notice">
            <p className="notice_crumb"><Link to="/notices">공지사항</Link></p>

            <header className="notice_view-head">
                <h1>
                    {notice.isPinned && <span className="notice_badge"><FaThumbtack aria-hidden="true" /> 공지</span>}
                    {notice.title}
                </h1>
                <p className="notice_view-meta">
                    <span>{notice.authorName ?? '관리자'}</span>
                    <span>{formatDate(notice.createdAt)}</span>
                    <span><FaEye aria-hidden="true" /> {notice.viewCount}</span>
                </p>
            </header>

            <div className="notice_content">{notice.content}</div>

            <PostReactions type="notice" postId={notice.id} />
            <Comments type="notice" postId={notice.id} />

            <nav className="notice_pager notice_pager--after-comments" aria-label="이전/다음 글">
                <div>
                    <span className="notice_pager-label"><FaChevronUp aria-hidden="true" /> 다음 글</span>
                    {next ? <Link to={`/notices/${next.id}`}>{next.title}</Link> : <span className="notice_pager-none">다음 글이 없습니다.</span>}
                </div>
                <div>
                    <span className="notice_pager-label"><FaChevronDown aria-hidden="true" /> 이전 글</span>
                    {prev ? <Link to={`/notices/${prev.id}`}>{prev.title}</Link> : <span className="notice_pager-none">이전 글이 없습니다.</span>}
                </div>
            </nav>

            <div className="notice_actions">
                <Link to="/notices" className="ui-btn ui-btn--ghost">목록</Link>
                {notice.canEdit && <Link to={`/notices/${notice.id}/edit`} className="ui-btn">수정</Link>}
                {notice.canDelete && (
                    <button type="button" className="ui-btn ui-btn--danger" onClick={handleDelete}>삭제</button>
                )}
            </div>
        </article>
    )
}
