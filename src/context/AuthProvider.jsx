import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '../api/client'
import { AuthContext } from './authContext'

export default function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(true)

    const refresh = useCallback(async () => {
        try {
            const data = await api('/auth/me')
            setUser(data?.user ?? null)
        } catch {
            setUser(null)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        refresh()
    }, [refresh])

    const login = useCallback(async (email, password) => {
        const { user } = await api('/auth/login', { method: 'POST', body: { email, password } })
        setUser(user)
        return user
    }, [])

    const signup = useCallback(async (form) => {
        const { user } = await api('/auth/signup', { method: 'POST', body: form })
        setUser(user)
        return user
    }, [])

    const logout = useCallback(async () => {
        try {
            await api('/auth/logout', { method: 'POST' })
        } finally {
            setUser(null)
        }
    }, [])

    const value = useMemo(
        () => ({
            user,
            loading,
            isAdmin: user?.role === 'admin',
            // 글·프로젝트를 쓸 수 있는 권한 (랩원 이상). 방문자는 비로그인과 같이 읽기만 가능
            isMember: user?.role === 'member' || user?.role === 'admin',
            login,
            signup,
            logout,
            refresh,
            setUser,
        }),
        [user, loading, login, signup, logout, refresh],
    )

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
