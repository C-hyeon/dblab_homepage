import { useEffect, useState } from 'react'
import { FaRegClock } from 'react-icons/fa'
import useAuth from '../hooks/useAuth'

const WARN_SECONDS = 5 * 60   // 5분 이하로 남으면 강조

/** 초 → 'MM:SS' */
const format = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`

/**
 * 헤더의 로그인 남은 시간 (MM:SS). 누르면 다시 1시간으로 연장합니다.
 * 시간이 다 되면 AuthProvider 가 알림 없이 로그아웃합니다.
 */
export default function SessionTimer() {
    const { deadline, extend } = useAuth()
    const [now, setNow] = useState(() => Date.now())
    const [pending, setPending] = useState(false)

    // 1초마다 갱신 (초가 바뀌는 시점에 맞춰 표시가 밀리지 않도록 정렬)
    useEffect(() => {
        if (!deadline) return
        let timer
        const tick = () => {
            const t = Date.now()
            setNow(t)
            const rest = deadline - t
            if (rest > 0) timer = setTimeout(tick, (rest % 1000 || 1000) + 5)
        }
        tick()
        return () => clearTimeout(timer)
    }, [deadline])

    if (!deadline) return null

    const left = Math.max(0, Math.ceil((deadline - now) / 1000))

    async function handleClick() {
        setPending(true)
        try {
            await extend()
        } catch {
            // 만료(401)면 AuthProvider 가 로그아웃 처리, 그 외 오류는 남은 시간 그대로 유지
        } finally {
            setPending(false)
        }
    }

    return (
        <button
            type="button"
            className={`nav_timer${left <= WARN_SECONDS ? ' is-warning' : ''}`}
            onClick={handleClick}
            disabled={pending}
            title="누르면 1시간 연장됩니다"
            aria-label={`남은 시간 ${Math.floor(left / 60)}분 ${left % 60}초. 누르면 1시간으로 연장`}
        >
            <FaRegClock aria-hidden="true" />
            <span className="nav_timer-time" aria-hidden="true">{format(left)}</span>
        </button>
    )
}
