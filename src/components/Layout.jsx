import { Link, Outlet, useLocation } from 'react-router-dom'
import Nav from './Nav'
import Footer from './Footer'
import ScrollManager from './ScrollManager'
import useAuth from '../hooks/useAuth'
import '../styles/layout.scss'

export default function Layout() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  // 초기 비밀번호 계정: 비밀번호를 바꾸기 전까지 모든 페이지 상단에 안내 (변경 화면 자체에서는 생략)
  const showPasswordBanner = user?.mustChangePassword && pathname !== '/profile/edit'

  return (
    <div className="layout">
        <ScrollManager />
        <Nav />
        {showPasswordBanner && (
            <div className="password-banner" role="alert">
                <p>초기 비밀번호를 사용 중입니다. 비밀번호를 변경해야 글 작성·수정 기능을 이용할 수 있습니다.</p>
                <Link to="/profile/edit#password" className="ui-btn ui-btn--sm">비밀번호 변경</Link>
            </div>
        )}
        <main className="container">
            <Outlet />
        </main>
        <Footer />
    </div>
  )
}
