import { useEffect, useState } from 'react'
import { motion as Motion } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import { FaArrowRight, FaGlobe, FaGamepad, FaRobot, FaDatabase, FaThumbtack } from 'react-icons/fa'
import useTitle from '../hooks/useTitle'
import PROJECT_DATA from '../data/projects.json'
import { api } from '../api/client'
import { CATEGORY_LABEL, ICON_TO_CATEGORY, formatDate, formatPeriod } from '../constants/project'
import { AREAS } from '../constants/research'
import CategoryIcon from '../components/CategoryIcon'
import ResearchIcon from '../components/ResearchIcon'
import '../styles/home.scss'

const ICONS = {
    globe: <FaGlobe />,
    gamepad: <FaGamepad />,
    robot: <FaRobot />,
    database: <FaDatabase />
}

const heroVariants = {
    hidden:  { y: -50, opacity: 0 },
    visible: { y: 0,  opacity: 1, transition: { duration: 3, ease: [0.22, 1, 0.36, 1] } }
}

const reveal = {
    initial: { y: 24, opacity: 0 },
    whileInView: { y: 0, opacity: 1 },
    viewport: { once: true, amount: 0.2 },
    transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
}

/** 섹션 제목: 영문 소제목 + 한글 제목 + (선택) 더보기 링크 */
function SectionHead({ eyebrow, title, more }) {
    return (
        <div className="home_section-head">
            <span className="home_eyebrow">{eyebrow}</span>
            <h2 className="home_section-title">{title}</h2>
            {more && <Link className="home_more" to={more}>전체 보기 <FaArrowRight /></Link>}
        </div>
    )
}

export default function Home() {
    useTitle('HOME | DATABASE LAB')
    const navigate = useNavigate()
    const goToCategory = (card) => navigate(`/projects?category=${ICON_TO_CATEGORY[card.icon] ?? ''}`)

    const [notices, setNotices] = useState(null)
    const [projects, setProjects] = useState(null)

    useEffect(() => {
        const ctrl = new AbortController()
        api('/notices?limit=5', { signal: ctrl.signal })
            .then((d) => setNotices(d.items))
            .catch((e) => e.name !== 'AbortError' && setNotices([]))
        api('/projects?limit=3', { signal: ctrl.signal })
            .then((d) => setProjects(d.items))
            .catch((e) => e.name !== 'AbortError' && setProjects([]))
        return () => ctrl.abort()
    }, [])

    const cardAnimation = {
        animate: { x: ['0%', '-143%'] },
        transition: { duration: 18, ease: 'linear', repeat: Infinity }
    }

    return (
        <section className="home">
            {/* 1. 메인 비주얼 */}
            <figure className="home_hero">
                <Motion.div
                    className="home_imgwrap"
                    variants={heroVariants}
                    initial="hidden"
                    animate="visible"
                >
                    <img className="home_image" src="/images/databaseLAB.png" alt="데이터베이스 연구실" />
                    <figcaption className="home_hero-caption">
                        <span className="home_hero-eyebrow">DATABASE &amp; APPLICATION SYSTEM LAB</span>
                        <h1 className="home_title">데이터베이스 연구실</h1>
                        <p className="home_desc">데이터베이스 기술 기반의 응용 시스템을 연구하고 개발합니다.</p>
                        <div className="home_hero-actions">
                            <Link to="/intro" className="home_btn home_btn--light">연구실 소개</Link>
                            <Link to="/projects" className="home_btn home_btn--line">프로젝트 보기</Link>
                        </div>
                    </figcaption>
                </Motion.div>
            </figure>

            {/* 2. 연구 분야 */}
            <Motion.section className="home_section" {...reveal}>
                <SectionHead eyebrow="RESEARCH" title="연구 분야" more="/intro#research" />
                <div className="home_areas">
                    {AREAS.map((a) => (
                        <Link key={a.key} to={`/intro#area-${a.key}`} className="home_area">
                            <span className="home_area-icon"><ResearchIcon name={a.icon} /></span>
                            <h3>{a.short}</h3>
                            <p>{a.summary}</p>
                        </Link>
                    ))}
                </div>
            </Motion.section>

            {/* 3. 최근 소식 */}
            <Motion.section className="home_section" {...reveal}>
                <SectionHead eyebrow="NEWS" title="최근 소식" />
                <div className="home_news">
                    <div className="home_board">
                        <div className="home_board-head">
                            <h3>공지사항</h3>
                            <Link to="/notices" className="home_more">더보기 <FaArrowRight /></Link>
                        </div>
                        {notices === null ? (
                            <p className="home_board-empty">불러오는 중…</p>
                        ) : notices.length === 0 ? (
                            <p className="home_board-empty">등록된 공지사항이 없습니다.</p>
                        ) : (
                            <ul className="home_notices">
                                {notices.map((n) => (
                                    <li key={n.id}>
                                        <Link to={`/notices/${n.id}`}>
                                            {n.isPinned && <FaThumbtack className="home_pin" aria-label="고정" />}
                                            <span className="home_notice-title">{n.title}</span>
                                            <time>{formatDate(n.createdAt)}</time>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <div className="home_board">
                        <div className="home_board-head">
                            <h3>최근 프로젝트</h3>
                            <Link to="/projects" className="home_more">더보기 <FaArrowRight /></Link>
                        </div>
                        {projects === null ? (
                            <p className="home_board-empty">불러오는 중…</p>
                        ) : projects.length === 0 ? (
                            <p className="home_board-empty">등록된 프로젝트가 없습니다.</p>
                        ) : (
                            <ul className="home_projects">
                                {projects.map((p) => (
                                    <li key={p.id}>
                                        <Link to={`/projects/${p.id}`}>
                                            <span className="home_project-thumb">
                                                {p.thumbnail ? <img src={p.thumbnail} alt="" /> : <CategoryIcon category={p.category} />}
                                            </span>
                                            <span className="home_project-text">
                                                <strong>{p.title}</strong>
                                                <small>
                                                    {CATEGORY_LABEL[p.category]}
                                                    {formatPeriod(p.startDate, p.endDate) && ` · ${formatPeriod(p.startDate, p.endDate)}`}
                                                </small>
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            </Motion.section>

            {/* 4. 프로젝트 분야 (기존 슬라이더) */}
            <section className="home_section">
                <SectionHead eyebrow="PROJECTS" title="프로젝트" more="/projects" />
                <div className="home_animate">
                    <Motion.div className="home_track" {...cardAnimation}>
                        {PROJECT_DATA.map(card => (
                            <article
                                key={`A-${card.id}`}
                                className="home_card home_card--link"
                                role="link"
                                tabIndex={0}
                                onClick={() => goToCategory(card)}
                                onKeyDown={(e) => e.key === 'Enter' && goToCategory(card)}
                            >
                                <h3 className="home_card-title">{card.title}</h3>
                                <div className="home_card-icon">{ICONS[card.icon]}</div>
                                <p className="home_card-desc">{card.desc}</p>
                            </article>
                        ))}
                        {PROJECT_DATA.map(card => (
                            <article
                                key={`B-${card.id}`}
                                className="home_card home_card--link"
                                aria-hidden="true"
                                onClick={() => goToCategory(card)}
                            >
                                <h3 className="home_card-title">{card.title}</h3>
                                <div className="home_card-icon">{ICONS[card.icon]}</div>
                                <p className="home_card-desc">{card.desc}</p>
                            </article>
                        ))}
                    </Motion.div>
                </div>
            </section>

            {/* 5. 랩원 모집 배너 */}
            <Motion.aside className="home_cta" {...reveal}>
                <div>
                    <span className="home_eyebrow home_eyebrow--light">JOIN US</span>
                    <h2>함께 연구할 랩원을 모집합니다</h2>
                    <p>데이터베이스, 웹, 게임 · VR, 정보보안에 관심 있는 학생이라면 누구나 환영합니다.</p>
                </div>
                <div className="home_cta-actions">
                    <Link to="/etc#recruit" className="home_btn home_btn--light">모집 안내</Link>
                    <Link to="/etc#location" className="home_btn home_btn--line">오시는 길</Link>
                </div>
            </Motion.aside>
        </section>
    )
}
