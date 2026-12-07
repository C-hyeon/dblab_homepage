import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FaCamera, FaImages, FaPlus, FaSearch } from 'react-icons/fa'
import { api, toQuery } from '../api/client'
import { formatDate } from '../constants/project'
import Pagination from '../components/Pagination'
import PostStats from '../components/PostStats'
import useAuth from '../hooks/useAuth'
import useTitle from '../hooks/useTitle'
import '../styles/gallery.scss'

const LIMIT = 12

export default function Gallery() {
    useTitle('GALLERY | DATABASE LAB')
    const { isMember } = useAuth()
    const [params, setParams] = useSearchParams()
    const q = params.get('q') || ''
    const page = Number(params.get('page')) || 1

    const [result, setResult] = useState(null)
    const [error, setError] = useState('')
    const [keyword, setKeyword] = useState(q)

    useEffect(() => setKeyword(q), [q])

    useEffect(() => {
        const ctrl = new AbortController()
        setError('')
        api(`/gallery${toQuery({ q, page, limit: LIMIT })}`, { signal: ctrl.signal })
            .then(setResult)
            .catch((err) => err.name !== 'AbortError' && setError(err.message))
        return () => ctrl.abort()
    }, [q, page])

    function update(next) {
        const merged = { q, page: '', ...next }
        setParams(Object.fromEntries(Object.entries(merged).filter(([, v]) => v && v !== 1)))
    }

    return (
        <section className="gallery">
            <div className="gallery_heading">
                <div>
                    <h1>갤러리</h1>
                    <p className="gallery_desc">데이터베이스 연구실의 일상과 활동을 사진으로 기록합니다.</p>
                </div>
                {isMember && <Link to="/gallery/new" className="ui-btn"><FaPlus /> 사진 올리기</Link>}
            </div>

            <div className="gallery_toolbar">
                <p className="gallery_total">
                    {result ? <>총 <strong>{result.total}</strong>개의 앨범</> : ' '}
                </p>
                <form
                    className="gallery_search"
                    role="search"
                    onSubmit={(e) => {
                        e.preventDefault()
                        update({ q: keyword.trim() })
                    }}
                >
                    <input
                        className="ui-input"
                        type="search"
                        placeholder="제목 검색"
                        value={keyword}
                        onChange={(e) => setKeyword(e.target.value)}
                    />
                    <button type="submit" className="ui-btn" aria-label="검색"><FaSearch /></button>
                </form>
            </div>

            {error && <p className="ui-status ui-status--error">{error}</p>}
            {!result && !error && <p className="ui-status">불러오는 중…</p>}

            {result && result.items.length === 0 && (
                <div className="ui-empty gallery_empty">
                    <FaCamera aria-hidden="true" />
                    <p>{q ? '검색 결과가 없습니다.' : '아직 올라온 사진이 없습니다.'}</p>
                </div>
            )}

            {result && result.items.length > 0 && (
                <>
                    <ul className="gallery_grid">
                        {result.items.map((p) => (
                            <li key={p.id}>
                                <Link to={`/gallery/${p.id}`} className="gallery_card">
                                    <div className="gallery_thumb">
                                        {p.cover ? (
                                            <img src={p.cover.thumbUrl} alt="" loading="lazy" />
                                        ) : (
                                            <FaCamera className="gallery_thumb-icon" aria-hidden="true" />
                                        )}
                                        {p.photoCount > 1 && (
                                            <span className="gallery_count" aria-label={`사진 ${p.photoCount}장`}>
                                                <FaImages aria-hidden="true" /> {p.photoCount}
                                            </span>
                                        )}
                                    </div>
                                    <div className="gallery_body">
                                        <h2 className="gallery_title">{p.title}</h2>
                                        <p className="gallery_meta">
                                            <span>{formatDate(p.createdAt)}</span>
                                            {p.authorName && <span>{p.authorName}</span>}
                                            <PostStats className="gallery_stats" likeCount={p.likeCount} commentCount={p.commentCount} />
                                        </p>
                                    </div>
                                </Link>
                            </li>
                        ))}
                    </ul>
                    <Pagination page={result.page} totalPages={result.totalPages} onChange={(n) => update({ page: n })} />
                </>
            )}
        </section>
    )
}
