import { Navigate, useLocation } from 'react-router-dom'
import useAuth from '../hooks/useAuth'

/** 로그인(및 관리자) 전용 라우트 가드 */
export default function RequireAuth({ admin = false, children }) {
    const { user, loading } = useAuth()
    const location = useLocation()

    if (loading) return <p className="ui-status">불러오는 중…</p>
    if (!user) return <Navigate to="/login" replace state={{ from: location }} />
    if (admin && user.role !== 'admin') {
        return <p className="ui-status ui-status--error">관리자만 접근할 수 있는 페이지입니다.</p>
    }
    return children
}
