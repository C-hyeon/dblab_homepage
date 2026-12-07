import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FaSearch, FaTrash } from 'react-icons/fa'
import { api, toQuery } from '../api/client'
import { POST_TYPES, formatDateTime } from '../constants/posts'
import Pagination from './Pagination'

const LIMIT = 20

/**
 * 관리자 페이지 > 댓글 관리
 * 모든 게시판의 댓글을 최신순으로 보고 삭제합니다. (수정은 각 게시글의 댓글에서 바로 할 수 있습니다)
 */
export default function AdminComments({ onChange }) {
    const [type, setType] = useState('')
    const [q, setQ] = useState('')
    const [keyword, setKeyword] = useState('')
    const [page, setPage] = useState(1)
    const [result, setResult] = useState(null)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')

    const load = useCallback(async (signal) => {
        try {
            setResult(await api(`/admin/comments${toQuery({ type, q, page, limit: LIMIT })}`, { signal }))
        } catch (err) {
            if (err.name !== 'AbortError') setError(err.message)
        }
    }, [type, q, page])

    useEffect(() => {
        const ctrl = new AbortController()
        load(ctrl.signal)
        return () => ctrl.abort()
    }, [load])

    // 마지막 페이지의 댓글을 모두 지우면 앞 페이지로
    useEffect(() => {
        if (result && !result.items.length && result.page > 1) setPage(result.totalPages)
    }, [result])

    async function remove(c) {
        if (!window.confirm(`${c.authorName ?? '탈퇴한 회원'}님의 댓글을 삭제하시겠습니까?\n답글이 달린 댓글은 '삭제된 댓글입니다.'로 표시됩니다.`)) return
        setError('')
        setNotice('')
        try {
            await api(`/comments/${c.id}`, { method: 'DELETE' })
            setNotice('댓글을 삭제했습니다.')
            await load()
            onChange?.()
        } catch (err) {
            setError(err.message)
        }
    }

    return (
        <div className="ui-panel admin_panel">
            <div className="admin_panel-head">
                <p className="ui-hint">작성자 본인과 관리자만 댓글을 수정·삭제할 수 있습니다. 댓글 수정은 해당 게시글에서 할 수 있습니다.</p>
                <form
                    className="admin_filter"
                    role="search"
                    onSubmit={(e) => {
                        e.preventDefault()
                        setPage(1)
                        setQ(keyword.trim())
                    }}
                >
                    <select
                        className="ui-input ui-input--sm"
                        value={type}
                        aria-label="게시판"
                        onChange={(e) => {
                            setPage(1)
                            setType(e.target.value)
                        }}
                    >
                        <option value="">전체 게시판</option>
                        {Object.entries(POST_TYPES).map(([key, t]) => <option key={key} value={key}>{t.label}</option>)}
                    </select>
                    <input
                        className="ui-input ui-input--sm"
                        type="search"
                        value={keyword}
                        onChange={(e) => setKeyword(e.target.value)}
                        placeholder="내용·작성자 검색"
                        aria-label="댓글 검색"
                    />
                    <button type="submit" className="ui-icon-btn" aria-label="검색"><FaSearch /></button>
                </form>
            </div>

            {error && <p className="ui-error">{error}</p>}
            {notice && <p className="ui-success">{notice}</p>}

            {result && (result.items.length === 0 ? (
                <p className="ui-empty">{q || type ? '조건에 맞는 댓글이 없습니다.' : '아직 작성된 댓글이 없습니다.'}</p>
            ) : (
                <div className="admin_table-wrap">
                    <table className="admin_table">
                        <thead>
                            <tr>
                                <th>게시판</th>
                                <th>게시글</th>
                                <th>댓글</th>
                                <th>작성자</th>
                                <th>작성일</th>
                                <th aria-label="관리" />
                            </tr>
                        </thead>
                        <tbody>
                            {result.items.map((c) => (
                                <tr key={c.id}>
                                    <td><span className="ui-badge">{POST_TYPES[c.targetType]?.label}</span></td>
                                    <td className="admin_ellipsis">
                                        {c.targetTitle ? (
                                            <Link className="ui-link" to={`${POST_TYPES[c.targetType].path}/${c.targetId}`} title={c.targetTitle}>
                                                {c.targetTitle}
                                            </Link>
                                        ) : <span className="ui-hint">삭제된 게시글</span>}
                                    </td>
                                    <td className="admin_ellipsis admin_comment-text" title={c.content}>
                                        {c.parentId && <span className="admin_reply">답글</span>}
                                        {c.content}
                                    </td>
                                    <td>{c.authorName ?? <span className="ui-hint">탈퇴한 회원</span>}</td>
                                    <td>{formatDateTime(c.createdAt)}</td>
                                    <td className="admin_cell-actions">
                                        <button type="button" className="ui-icon-btn ui-icon-btn--danger" aria-label="댓글 삭제" onClick={() => remove(c)}>
                                            <FaTrash />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ))}

            {result && <Pagination page={result.page} totalPages={result.totalPages} onChange={setPage} />}
        </div>
    )
}
