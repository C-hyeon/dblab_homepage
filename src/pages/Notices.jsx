import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FaPen, FaRegComment, FaSearch, FaThumbtack } from 'react-icons/fa'
import { api, toQuery } from '../api/client'
import { formatDate } from '../constants/project'
import Pagination from '../components/Pagination'
import useAuth from '../hooks/useAuth'
import useTitle from '../hooks/useTitle'
import '../styles/notice.scss'

const LIMIT = 10

export default function Notices() {
    useTitle('NOTICE | DATABASE LAB')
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
        api(`/notices${toQuery({ q, page, limit: LIMIT })}`, { signal: ctrl.signal })
            .then(setResult)
            .catch((err) => err.name !== 'AbortError' && setError(err.message))
        return () => ctrl.abort()
    }, [q, page])

    function update(next) {
        const merged = { q, page: '', ...next }
        setParams(Object.fromEntries(Object.entries(merged).filter(([, v]) => v && v !== 1)))
    }

    return (
        <section className="notice">
            <div className="notice_heading">
                <div>
                    <h1>공지사항</h1>
                    <p className="notice_desc">연구실 소식과 안내 사항을 알려드립니다.</p>
                </div>
                {isMember && <Link to="/notices/new" className="ui-btn"><FaPen /> 글쓰기</Link>}
            </div>

            <div className="notice_toolbar">
                <p className="notice_total">
                    {result ? <>총 <strong>{result.total}</strong>건</> : ' '}
                </p>
                <form
                    className="notice_search"
                    role="search"
                    onSubmit={(e) => {
                        e.preventDefault()
                        update({ q: keyword.trim() })
                    }}
                >
                    <input
                        className="ui-input"
                        type="search"
                        placeholder="제목, 내용 검색"
                        value={keyword}
                        onChange={(e) => setKeyword(e.target.value)}
                    />
                    <button type="submit" className="ui-btn" aria-label="검색"><FaSearch /></button>
                </form>
            </div>

            {error && <p className="ui-status ui-status--error">{error}</p>}
            {!result && !error && <p className="ui-status">불러오는 중…</p>}

            {result && (
                <>
                    <table className="notice_table">
                        <colgroup>
                            <col className="notice_col-no" />
                            <col />
                            <col className="notice_col-author" />
                            <col className="notice_col-date" />
                            <col className="notice_col-views" />
                            <col className="notice_col-likes" />
                        </colgroup>
                        <thead>
                            <tr>
                                <th scope="col">번호</th>
                                <th scope="col">제목</th>
                                <th scope="col">작성자</th>
                                <th scope="col">작성일</th>
                                <th scope="col">조회</th>
                                <th scope="col">좋아요</th>
                            </tr>
                        </thead>
                        <tbody>
                            {result.items.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="notice_empty">
                                        {q ? '검색 결과가 없습니다.' : '등록된 공지사항이 없습니다.'}
                                    </td>
                                </tr>
                            )}
                            {result.items.map((n, i) => (
                                <tr key={n.id} className={n.isPinned ? 'is-pinned' : ''}>
                                    <td className="notice_no">
                                        {n.isPinned
                                            ? <span className="notice_badge"><FaThumbtack aria-hidden="true" /> 공지</span>
                                            : result.total - (result.page - 1) * LIMIT - i}
                                    </td>
                                    <td className="notice_title-cell">
                                        <div className="notice_title-line">
                                            <Link to={`/notices/${n.id}`}>{n.title}</Link>
                                            {n.commentCount > 0 && (
                                                <span className="notice_comment-count" title={`댓글 ${n.commentCount}개`}>
                                                    <FaRegComment aria-hidden="true" />
                                                    <span className="ui-visually-hidden">댓글 </span>
                                                    {n.commentCount}
                                                </span>
                                            )}
                                        </div>
                                        <span className="notice_mobile-meta">
                                            {formatDate(n.createdAt)} · 조회 {n.viewCount} · 좋아요 {n.likeCount}
                                        </span>
                                    </td>
                                    <td className="notice_meta">{n.authorName ?? '-'}</td>
                                    <td className="notice_meta">{formatDate(n.createdAt)}</td>
                                    <td className="notice_meta">{n.viewCount}</td>
                                    <td className="notice_meta">{n.likeCount}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <Pagination page={result.page} totalPages={result.totalPages} onChange={(n) => update({ page: n })} />
                </>
            )}
        </section>
    )
}
