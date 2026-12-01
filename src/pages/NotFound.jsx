import { Link } from 'react-router-dom'
import useTitle from '../hooks/useTitle'

export default function NotFound() {
    useTitle('404 | DATABASE LAB')
    return (
        <section className="ui-notfound">
            <h1>페이지를 찾을 수 없습니다</h1>
            <p>주소가 잘못되었거나 삭제된 페이지입니다.</p>
            <Link to="/" className="ui-btn">홈으로</Link>
        </section>
    )
}
