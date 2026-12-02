import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '../api/client'
import { AuthContext } from './authContext'

/** 같은 브라우저의 다른 탭과 로그인 연장·로그아웃을 맞추는 채널 */
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('dblab-auth') : null
const broadcast = (type) => channel?.postMessage({ type })

/**
 * 로그인 상태 + 로그인 유지 시간 관리
 * - 서버가 알려준 남은 시간(expiresIn, ms)으로 만료 시각(deadline)을 계산합니다.
 * - 만료 시각이 되면 알림 없이 로그아웃합니다. (페이지 이동과 관계없이 로그인 시점부터 계산)
 * - extend(): 만료 전에 호출하면 지금부터 다시 1시간으로 초기화됩니다.
 */
export default function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [deadline, setDeadline] = useState(null)   // 로그인 만료 시각 (Date.now() 기준 ms)
    const [loading, setLoading] = useState(true)

    /** 서버 응답({ user, expiresIn })을 상태에 반영 */
    const applySession = useCallback((data) => {
        const next = data?.user ?? null
        setUser(next)
        setDeadline(next && data.expiresIn > 0 ? Date.now() + data.expiresIn : null)
        return next
    }, [])

    const clearSession = useCallback(() => {
        setUser(null)
        setDeadline(null)
    }, [])

    /** 회원정보 수정 화면 등에서 user 를 직접 바꿀 때 사용 (null = 탈퇴 → 로그아웃 처리) */
    const updateUser = useCallback((next) => {
        if (next) return setUser(next)
        clearSession()
        broadcast('logout')
    }, [clearSession])

    const refresh = useCallback(async () => {
        try {
            applySession(await api('/auth/me'))
        } catch {
            clearSession()
        } finally {
            setLoading(false)
        }
    }, [applySession, clearSession])

    useEffect(() => {
        refresh()
    }, [refresh])

    const login = useCallback(async (email, password) => {
        const user = applySession(await api('/auth/login', { method: 'POST', body: { email, password } }))
        broadcast('session')
        return user
    }, [applySession])

    const signup = useCallback(async (form) => {
        const user = applySession(await api('/auth/signup', { method: 'POST', body: form }))
        broadcast('session')
        return user
    }, [applySession])

    const logout = useCallback(async () => {
        try {
            await api('/auth/logout', { method: 'POST' })
        } finally {
            clearSession()
            broadcast('logout')
        }
    }, [clearSession])

    /**
     * 시간 만료: 알림 없이 로그아웃 후 페이지 새로고침 (다른 탭도 함께 새로고침)
     * 쿠키도 같은 시각에 만료되지만 확실히 지우도록 서버에 로그아웃을 먼저 요청합니다.
     * 새로고침 후 로그인 전용 페이지(작성·수정 등)는 RequireAuth 가 로그인 화면으로 보냅니다.
     */
    const expire = useCallback(async () => {
        clearSession()
        broadcast('expired')
        await api('/auth/logout', { method: 'POST' }).catch(() => {})
        window.location.reload()
    }, [clearSession])

    /** 로그인 시간 연장 (다시 1시간). 이미 만료됐으면 로그아웃 */
    const extend = useCallback(async () => {
        try {
            applySession(await api('/auth/refresh', { method: 'POST' }))
            broadcast('session')
        } catch (err) {
            if (err.status === 401) expire()
            throw err
        }
    }, [applySession, expire])

    // 만료 시각에 자동 로그아웃.
    // 백그라운드 탭·절전 중에는 타이머가 늦게 실행될 수 있어 화면으로 돌아올 때 한 번 더 확인합니다.
    useEffect(() => {
        if (!deadline) return
        const check = () => {
            if (Date.now() >= deadline) expire()
        }
        const timer = setTimeout(check, Math.max(0, deadline - Date.now()))
        document.addEventListener('visibilitychange', check)
        window.addEventListener('focus', check)
        return () => {
            clearTimeout(timer)
            document.removeEventListener('visibilitychange', check)
            window.removeEventListener('focus', check)
        }
    }, [deadline, expire])

    // 다른 탭에서 로그인·연장하면 서버에서 새 만료 시각을 받아오고, 로그아웃하면 이 탭도 로그아웃,
    // 시간 만료로 로그아웃되면 이 탭도 새로고침
    useEffect(() => {
        if (!channel) return
        const onMessage = ({ data }) => {
            if (data?.type === 'session') refresh()
            else if (data?.type === 'logout') clearSession()
            else if (data?.type === 'expired') {
                clearSession()
                window.location.reload()
            }
        }
        channel.addEventListener('message', onMessage)
        return () => channel.removeEventListener('message', onMessage)
    }, [refresh, clearSession])

    const value = useMemo(
        () => ({
            user,
            loading,
            deadline,
            isAdmin: user?.role === 'admin',
            // 글·프로젝트를 쓸 수 있는 권한 (랩원 이상). 방문자는 비로그인과 같이 읽기만 가능
            isMember: user?.role === 'member' || user?.role === 'admin',
            login,
            signup,
            logout,
            extend,
            refresh,
            setUser: updateUser,
        }),
        [user, loading, deadline, login, signup, logout, extend, refresh, updateUser],
    )

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
