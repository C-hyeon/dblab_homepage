import { useContext } from 'react'
import { AuthContext } from '../context/authContext'

export default function useAuth() {
    const ctx = useContext(AuthContext)
    if (!ctx) throw new Error('useAuth 는 AuthProvider 안에서 사용해야 합니다.')
    return ctx
}
