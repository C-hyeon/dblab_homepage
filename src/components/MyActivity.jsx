import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FaBookmark, FaHeart, FaRegComment, FaTimes } from 'react-icons/fa'
import { api } from '../api/client'
import { POST_TYPES } from '../constants/posts'
import { formatDate } from '../constants/project'

/** 내 활동 탭: 스크랩 / 댓글 단 글 / 좋아요 표시한 글 */
const TABS = [
    {
        key: 'scraps',
        label: '스크랩',
        icon: FaBookmark,
        dateLabel: '스크랩',
        empty: '스크랩한 글이 없습니다.',
        hint: '글에서 스크랩을 누르면 여기에 모입니다.',
        remove: { path: 'scrap', label: '스크랩 취소' },
    },
    {
        key: 'comments',
        label: '댓글 단 글',
        icon: FaRegComment,
        dateLabel: '마지막 댓글',
        empty: '댓글을 단 글이 없습니다.',
        hint: '삭제한 댓글은 포함되지 않습니다.',
    },
    {
        key: 'likes',
        label: '좋아요 표시한 글',
        icon: FaHeart,
        dateLabel: '좋아요',
        empty: '좋아요 표시한 글이 없습니다.',
        hint: '글에서 좋아요를 누르면 여기에 모입니다.',
        remove: { path: 'like', label: '좋아요 취소' },
    },
]

export default function MyActivity() {
    const [tab, setTab] = useState('scraps')
    const [data, setData] = useState(null)   // { scraps, comments, likes }
    const [error, setError] = useState('')

    useEffect(() => {
        const ctrl = new AbortController()
        api('/users/me/activity', { signal: ctrl.signal })
            .then(setData)
            .catch((err) => err.name !== 'AbortError' && setError(err.message))
        return () => ctrl.abort()
    }, [])

    const current = TABS.find((t) => t.key === tab)
    const items = data?.[tab] ?? []

    async function remove(item) {
        const { path, label } = current.remove
        if (!window.confirm(`'${item.title}' ${label}하시겠습니까?`)) return
        try {
            await api(`${POST_TYPES[item.type].api}/${item.id}/${path}`, { method: 'DELETE' })
            setData((d) => ({ ...d, [tab]: d[tab].filter((x) => !(x.type === item.type && x.id === item.id)) }))
        } catch (err) {
            window.alert(err.message)
        }
    }

    return (
        <article className="ui-panel">
            <header className="ui-panel_header">
                <h2>내 활동</h2>
            </header>

            <div className="profile_tabs" role="tablist" aria-label="내 활동">
                {TABS.map((t) => (
                    <button
                        type="button"
                        role="tab"
                        key={t.key}
                        aria-selected={tab === t.key}
                        className={`ui-chip${tab === t.key ? ' ui-chip--active' : ''}`}
                        onClick={() => setTab(t.key)}
                    >
                        <t.icon aria-hidden="true" /> {t.label}
                        <span className="profile_tab-count">{data?.[t.key]?.length ?? ''}</span>
                    </button>
                ))}
            </div>

            <div role="tabpanel" aria-label={current.label}>
                {error ? (
                    <p className="ui-error">{error}</p>
                ) : !data ? (
                    <p className="ui-hint">불러오는 중…</p>
                ) : items.length === 0 ? (
                    <p className="ui-empty">
                        {current.empty}<br />
                        {current.hint}
                    </p>
                ) : (
                    <ul className="profile_posts">
                        {items.map((item) => (
                            <li key={`${item.type}-${item.id}`}>
                                <span className="ui-badge">{POST_TYPES[item.type]?.label}</span>
                                <Link to={`${POST_TYPES[item.type]?.path}/${item.id}`} className="profile_posts-title">
                                    {item.title}
                                </Link>
                                {tab === 'comments' && (
                                    <span className="profile_posts-count" title={`내 댓글 ${item.commentCount}개`}>
                                        <FaRegComment aria-hidden="true" /> {item.commentCount}
                                    </span>
                                )}
                                <time className="profile_posts-date" dateTime={item.at} title={`${current.dateLabel} ${formatDate(item.at)}`}>
                                    {formatDate(item.at)}
                                </time>
                                {current.remove && (
                                    <button
                                        type="button"
                                        className="ui-icon-btn ui-icon-btn--danger"
                                        aria-label={`${item.title} ${current.remove.label}`}
                                        title={current.remove.label}
                                        onClick={() => remove(item)}
                                    >
                                        <FaTimes />
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </article>
    )
}
