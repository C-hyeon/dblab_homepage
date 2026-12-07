import { useEffect, useState } from 'react'
import { FaBookmark, FaHeart, FaRegBookmark, FaRegHeart } from 'react-icons/fa'
import { api } from '../api/client'
import { POST_TYPES } from '../constants/posts'
import useAuth from '../hooks/useAuth'
import useLoginPrompt from '../hooks/useLoginPrompt'
import '../styles/comments.scss'

/**
 * 게시글 좋아요·스크랩 버튼 (공지사항·프로젝트·갤러리 공통)
 * 누구나 좋아요 수를 볼 수 있고, 누르기는 로그인한 회원만 가능합니다.
 */
export default function PostReactions({ type, postId }) {
    const { user, loading: authLoading } = useAuth()
    const promptLogin = useLoginPrompt()
    const [state, setState] = useState(null)   // { likeCount, liked, scrapped }
    const [pending, setPending] = useState('')
    const base = `${POST_TYPES[type].api}/${postId}`

    // 로그인 상태가 바뀌면 내 좋아요·스크랩 여부를 다시 받아옵니다.
    useEffect(() => {
        if (authLoading) return
        const ctrl = new AbortController()
        api(`${base}/reactions`, { signal: ctrl.signal })
            .then(setState)
            .catch(() => {})
        return () => ctrl.abort()
    }, [base, user?.id, authLoading])

    async function toggle(kind, on) {
        if (!user) return promptLogin()
        setPending(kind)
        try {
            setState(await api(`${base}/${kind}`, { method: on ? 'DELETE' : 'PUT' }))
        } catch (err) {
            window.alert(err.message)
        } finally {
            setPending('')
        }
    }

    if (!state) return <div className="reactions" aria-hidden="true" />

    return (
        <div className="reactions">
            <button
                type="button"
                className={`reactions_btn reactions_btn--like${state.liked ? ' is-on' : ''}`}
                aria-pressed={state.liked}
                disabled={pending === 'like'}
                onClick={() => toggle('like', state.liked)}
                title={user ? (state.liked ? '좋아요 취소' : '좋아요') : '로그인 후 누를 수 있습니다'}
            >
                {state.liked ? <FaHeart aria-hidden="true" /> : <FaRegHeart aria-hidden="true" />}
                좋아요 <strong>{state.likeCount}</strong>
            </button>
            <button
                type="button"
                className={`reactions_btn reactions_btn--scrap${state.scrapped ? ' is-on' : ''}`}
                aria-pressed={state.scrapped}
                disabled={pending === 'scrap'}
                onClick={() => toggle('scrap', state.scrapped)}
                title={user ? (state.scrapped ? '스크랩 취소' : '스크랩하면 내 프로필에서 모아 볼 수 있습니다') : '로그인 후 누를 수 있습니다'}
            >
                {state.scrapped ? <FaBookmark aria-hidden="true" /> : <FaRegBookmark aria-hidden="true" />}
                {state.scrapped ? '스크랩됨' : '스크랩'}
            </button>
        </div>
    )
}
