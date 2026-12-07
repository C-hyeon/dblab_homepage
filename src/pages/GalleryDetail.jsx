import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FaEye, FaImages } from 'react-icons/fa'
import { api } from '../api/client'
import { formatDate } from '../constants/project'
import Comments from '../components/Comments'
import Lightbox from '../components/Lightbox'
import PostReactions from '../components/PostReactions'
import useAuth from '../hooks/useAuth'
import useTitle from '../hooks/useTitle'
import '../styles/gallery.scss'

export default function GalleryDetail() {
    const { id } = useParams()
    const navigate = useNavigate()
    const { user, loading: authLoading } = useAuth()
    const [post, setPost] = useState(null)
    const [error, setError] = useState('')
    const [viewing, setViewing] = useState(null)   // 크게 보는 사진 순번
    const [deleting, setDeleting] = useState(false)

    useTitle(post ? `${post.title} | DATABASE LAB` : 'GALLERY | DATABASE LAB')

    // 로그인 확인이 끝난 뒤 조회해야 수정 권한(canEdit)이 정확하고, 조회수도 한 번만 올라갑니다.
    useEffect(() => {
        if (authLoading) return
        const ctrl = new AbortController()
        setError('')
        api(`/gallery/${id}?view=1`, { signal: ctrl.signal })
            .then(({ post }) => setPost(post))
            .catch((err) => err.name !== 'AbortError' && setError(err.message))
        return () => ctrl.abort()
    }, [id, user?.id, authLoading])

    const closeViewer = useCallback(() => setViewing(null), [])

    async function handleDelete() {
        if (!window.confirm('이 앨범과 사진을 모두 삭제하시겠습니까?')) return
        setDeleting(true)
        try {
            await api(`/gallery/${id}`, { method: 'DELETE' })
            navigate('/gallery', { replace: true })
        } catch (err) {
            window.alert(err.message)
            setDeleting(false)
        }
    }

    if (error) {
        return (
            <section className="gallery">
                <p className="ui-status ui-status--error">{error}</p>
                <p className="ui-status"><Link to="/gallery" className="ui-link">← 갤러리로</Link></p>
            </section>
        )
    }
    if (!post) return <p className="ui-status">불러오는 중…</p>

    return (
        <article className="gallery gallery-detail">
            <Link to="/gallery" className="ui-link gallery-detail_back">← 갤러리</Link>

            <header className="gallery-detail_header">
                <h1>{post.title}</h1>
                <p className="gallery-detail_meta">
                    {post.authorName && <span>{post.authorName}</span>}
                    <span>{formatDate(post.createdAt)}</span>
                    <span><FaImages aria-hidden="true" /> {post.photos.length}장</span>
                    <span><FaEye aria-hidden="true" /> {post.viewCount}</span>
                </p>
            </header>

            <ul className="gallery-detail_photos">
                {post.photos.map((p, i) => (
                    <li key={p.id}>
                        <button type="button" className="gallery-detail_photo" onClick={() => setViewing(i)} aria-label={`사진 ${i + 1} 크게 보기`}>
                            <img src={p.thumbUrl} width={p.width} height={p.height} alt="" loading="lazy" />
                        </button>
                    </li>
                ))}
            </ul>

            <PostReactions type="gallery" postId={post.id} />

            <div className="gallery-detail_actions">
                <Link to="/gallery" className="ui-btn ui-btn--ghost">목록</Link>
                {post.canEdit && <Link to={`/gallery/${post.id}/edit`} className="ui-btn">수정</Link>}
                {post.canDelete && (
                    <button type="button" className="ui-btn ui-btn--danger" onClick={handleDelete} disabled={deleting}>
                        {deleting ? '삭제 중…' : '삭제'}
                    </button>
                )}
            </div>

            <Comments type="gallery" postId={post.id} />

            <Lightbox photos={post.photos} index={viewing} onIndexChange={setViewing} onClose={closeViewer} title={post.title} />
        </article>
    )
}
