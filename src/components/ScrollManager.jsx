import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * 페이지 이동 시 맨 위로, #해시가 있으면 해당 섹션으로 스크롤합니다.
 * (드롭다운 메뉴의 /intro#research, /members#alumni 같은 링크용)
 * 데이터를 늦게 불러오는 섹션도 있어 최대 약 1초 동안 대상 요소를 기다립니다.
 */
export default function ScrollManager() {
    const { pathname, hash, key } = useLocation()
    const prevPath = useRef(pathname)

    useEffect(() => {
        const pathChanged = prevPath.current !== pathname
        prevPath.current = pathname

        if (!hash) {
            // 같은 페이지에서 검색 조건만 바뀐 경우(?page=2 등)는 스크롤을 유지합니다.
            if (pathChanged) window.scrollTo(0, 0)
            return
        }

        const id = decodeURIComponent(hash.slice(1))
        let tries = 0
        let raf
        const scroll = () => {
            const el = document.getElementById(id)
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
            else if (tries++ < 60) raf = requestAnimationFrame(scroll)
        }
        scroll()
        return () => cancelAnimationFrame(raf)
    }, [pathname, hash, key])

    return null
}
