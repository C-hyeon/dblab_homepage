import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { NAV, isGroupActive } from '../constants/navigation'
import useAuth from '../hooks/useAuth'
import SessionTimer from './SessionTimer'

export default function Nav() {
    const { user, isAdmin, logout } = useAuth()
    const navigate = useNavigate()
    const { pathname } = useLocation()
    const headerRef = useRef(null)
    const [scrolled, setScrolled] = useState(false)

    // 고정 헤더 높이를 --header-h 로 공유 → 섹션 이동(#앵커)·sticky 요소가 헤더에 가려지지 않게 합니다.
    // (좁은 화면에서 메뉴가 두 줄이 되면 높이가 바뀌므로 ResizeObserver 로 추적)
    useEffect(() => {
        const el = headerRef.current
        if (!el) return
        const apply = () => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`)
        apply()
        const ro = new ResizeObserver(apply)
        ro.observe(el)
        return () => ro.disconnect()
    }, [])

    // 스크롤을 내리면 헤더 아래에 그림자를 넣어 본문과 구분합니다.
    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 4)
        onScroll()
        window.addEventListener('scroll', onScroll, { passive: true })
        return () => window.removeEventListener('scroll', onScroll)
    }, [])

    async function handleLogout() {
        await logout()
        navigate('/')
    }

    return (
        <header ref={headerRef} className={`nav${scrolled ? ' nav--scrolled' : ''}`}>
            <div className="nav_inner">
                <NavLink to="/" className="logo">
                    <img src="/DBLABlogo.png" alt="Database Lab 로고" />
                    <span className="logo_text">DATABASE LAB</span>
                </NavLink>
                <nav className="nav_menu" aria-label="주 메뉴">
                    {NAV.map((group) => (
                        <div key={group.label} className="nav_item">
                            <Link
                                to={group.to}
                                className={`nav_top${isGroupActive(group, pathname) ? ' active' : ''}`}
                                aria-haspopup="true"
                            >
                                {group.label}
                            </Link>
                            <ul className="nav_sub">
                                {group.children.map((c) => (
                                    <li key={c.to}><Link to={c.to}>{c.label}</Link></li>
                                ))}
                            </ul>
                        </div>
                    ))}

                    <span className="nav_divider" aria-hidden="true" />

                    {user ? (
                        <>
                            {isAdmin && <NavLink to="/admin">관리</NavLink>}
                            <SessionTimer />
                            <NavLink to="/profile" className="nav_user">{user.name}님</NavLink>
                            <button type="button" className="nav_logout" onClick={handleLogout}>로그아웃</button>
                        </>
                    ) : (
                        <>
                            <NavLink to="/login">로그인</NavLink>
                            <NavLink to="/signup">회원가입</NavLink>
                        </>
                    )}
                </nav>
            </div>
        </header>
    )
}
