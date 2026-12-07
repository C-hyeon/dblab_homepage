import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FaPlus, FaSearch, FaTimes } from 'react-icons/fa'
import { api, toQuery } from '../api/client'
import { CATEGORIES, CATEGORY_LABEL, STATUSES, mainCategory, formatPeriod, projectStatus, splitTags } from '../constants/project'
import CategoryIcon from '../components/CategoryIcon'
import Pagination from '../components/Pagination'
import PostStats from '../components/PostStats'
import useAuth from '../hooks/useAuth'
import useTitle from '../hooks/useTitle'
import '../styles/project.scss'

export default function Projects() {
    useTitle('PROJECT | DATABASE LAB')
    const { isMember } = useAuth()
    const [params, setParams] = useSearchParams()

    const category = params.get('category') || ''
    const status = params.get('status') || ''
    const q = params.get('q') || ''
    const member = params.get('member') || ''
    const page = Number(params.get('page')) || 1

    const [result, setResult] = useState(null)
    const [error, setError] = useState('')
    const [keyword, setKeyword] = useState(q)
    const [memberName, setMemberName] = useState('')

    // URL 이 바뀌면(뒤로 가기 등) 검색창도 맞춰줍니다.
    useEffect(() => setKeyword(q), [q])

    useEffect(() => {
        const ctrl = new AbortController()
        setError('')
        api(`/projects${toQuery({ category, status, q, member, page })}`, { signal: ctrl.signal })
            .then(setResult)
            .catch((err) => err.name !== 'AbortError' && setError(err.message))
        return () => ctrl.abort()
    }, [category, status, q, member, page])

    useEffect(() => {
        if (!member) {
            setMemberName('')
            return
        }
        const ctrl = new AbortController()
        api(`/members/${member}`, { signal: ctrl.signal })
            .then(({ member }) => setMemberName(member.name))
            .catch(() => setMemberName('알 수 없는 멤버'))
        return () => ctrl.abort()
    }, [member])

    /** 필터 변경 시 페이지는 1로 초기화 */
    function update(next) {
        const merged = { category, status, q, member, ...next }
        if (!('page' in next)) merged.page = ''
        const clean = Object.fromEntries(Object.entries(merged).filter(([, val]) => val && val !== 1))
        setParams(clean)
    }

    function handleSearch(e) {
        e.preventDefault()
        update({ q: keyword.trim() })
    }

    return (
        <section className="board">
            <div className="board_heading">
                <h1>프로젝트</h1>
                {isMember && (
                    <Link to="/projects/new" className="ui-btn"><FaPlus /> 프로젝트 등록</Link>
                )}
            </div>
            <p className="board_desc">데이터베이스 연구실에서 진행한 프로젝트를 모아둔 게시판입니다.</p>

            <div className="board_toolbar">
                <div className="board_tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={!category}
                        className={`ui-chip${!category ? ' ui-chip--active' : ''}`}
                        onClick={() => update({ category: '' })}
                    >
                        전체
                    </button>
                    {CATEGORIES.map((c) => (
                        <button
                            type="button"
                            role="tab"
                            key={c.value}
                            aria-selected={category === c.value}
                            className={`ui-chip${category === c.value ? ' ui-chip--active' : ''}`}
                            onClick={() => update({ category: c.value })}
                        >
                            {c.label}
                        </button>
                    ))}
                </div>

                <form className="board_search" onSubmit={handleSearch} role="search">
                    <input
                        className="ui-input"
                        type="search"
                        placeholder="제목, 소개, 기술 스택 검색"
                        value={keyword}
                        onChange={(e) => setKeyword(e.target.value)}
                    />
                    <button type="submit" className="ui-btn" aria-label="검색"><FaSearch /></button>
                </form>
            </div>

            {(member || q) && (
                <div className="board_filters">
                    {member && (
                        <span className="ui-chip ui-chip--active">
                            멤버: {memberName || '…'}
                            <button type="button" aria-label="멤버 필터 해제" onClick={() => update({ member: '' })}><FaTimes /></button>
                        </span>
                    )}
                    {q && (
                        <span className="ui-chip ui-chip--active">
                            검색: {q}
                            <button type="button" aria-label="검색어 해제" onClick={() => update({ q: '' })}><FaTimes /></button>
                        </span>
                    )}
                </div>
            )}

            {error && <p className="ui-status ui-status--error">{error}</p>}
            {!result && !error && <p className="ui-status">불러오는 중…</p>}

            {result && (
                <>
                    <div className="board_summary-bar">
                        <p className="board_total">총 <strong>{result.total}</strong>개의 프로젝트</p>
                        <div className="board_status" role="group" aria-label="진행 상태">
                            {[{ value: '', label: '전체' }, ...STATUSES].map((s) => (
                                <button
                                    type="button"
                                    key={s.value || 'all'}
                                    aria-pressed={status === s.value}
                                    className={status === s.value ? 'is-active' : ''}
                                    onClick={() => update({ status: s.value })}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>
                    </div>
                    {result.items.length === 0 ? (
                        <p className="ui-empty board_empty">조건에 맞는 프로젝트가 없습니다.</p>
                    ) : (
                        <div className="board_grid">
                            {result.items.map((p) => <ProjectCard key={p.id} project={p} />)}
                        </div>
                    )}
                    <Pagination page={result.page} totalPages={result.totalPages} onChange={(n) => update({ page: n })} />
                </>
            )}
        </section>
    )
}

function ProjectCard({ project: p }) {
    const tags = splitTags(p.techStack).slice(0, 4)
    return (
        <Link to={`/projects/${p.id}`} className="board_card">
            <div className="board_thumb">
                {p.thumbnail ? (
                    <img src={p.thumbnail} alt="" loading="lazy" />
                ) : (
                    <span className="board_thumb-icon"><CategoryIcon category={mainCategory(p.categories)} /></span>
                )}
                <span className="board_categories">
                    {p.categories.map((c) => <span key={c} className="ui-badge board_category">{CATEGORY_LABEL[c]}</span>)}
                </span>
                <span className={`board_state board_state--${projectStatus(p.endDate)}`}>
                    {projectStatus(p.endDate) === 'ongoing' ? '진행 중' : '완료'}
                </span>
            </div>
            <div className="board_body">
                <h3 className="board_title">{p.title}</h3>
                {p.summary && <p className="board_summary">{p.summary}</p>}
                {tags.length > 0 && (
                    <ul className="ui-tags">{tags.map((t) => <li key={t}>{t}</li>)}</ul>
                )}
                <div className="board_meta">
                    <span className="board_members">{p.members.map((m) => m.name).join(', ') || '참여 멤버 없음'}</span>
                    <span className="board_info">
                        {formatPeriod(p.startDate, p.endDate)}
                        <PostStats className="board_stats" viewCount={p.viewCount} likeCount={p.likeCount} commentCount={p.commentCount} />
                    </span>
                </div>
            </div>
        </Link>
    )
}
