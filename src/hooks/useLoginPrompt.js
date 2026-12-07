import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/** 비로그인 사용자가 로그인 전용 기능을 누르면 로그인 페이지로 안내 (로그인 후 지금 페이지로 돌아옴) */
export default function useLoginPrompt() {
    const navigate = useNavigate()
    const location = useLocation()
    return useCallback(() => {
        if (window.confirm('로그인이 필요합니다. 로그인 페이지로 이동할까요?')) {
            navigate('/login', { state: { from: location } })
        }
    }, [navigate, location])
}
