import { Navigate, useLocation } from 'react-router-dom'
import useAuth from '../hooks/useAuth'

/** 로그인 전용 라우트 가드. member: 랩원 이상, admin: 관리자만 */
export default function RequireAuth({ admin = false, member = false, children }) {
    const { user, loading, isAdmin, isMember } = useAuth()
    const location = useLocation()

    if (loading) return <p className="ui-status">불러오는 중…</p>
    if (!user) return <Navigate to="/login" replace state={{ from: location }} />
    if (admin && !isAdmin) {
        return <p className="ui-status ui-status--error">관리자만 접근할 수 있는 페이지입니다.</p>
    }
    if (member && !isMember) {
        return <p className="ui-status ui-status--error">랩원만 이용할 수 있습니다. 관리자에게 랩원 권한을 요청하세요.</p>
    }
    return children
}
