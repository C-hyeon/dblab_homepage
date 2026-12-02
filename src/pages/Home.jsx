import { useEffect, useState } from 'react'
import { AnimatePresence, motion as Motion, useReducedMotion } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import { FaArrowRight, FaGlobe, FaGamepad, FaRobot, FaDatabase, FaThumbtack } from 'react-icons/fa'
import useTitle from '../hooks/useTitle'
import PROJECT_DATA from '../data/projects.json'
import { api } from '../api/client'
import { ICON_TO_CATEGORY, categoryLabels, formatDate, formatPeriod, mainCategory } from '../constants/project'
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

const SLIDE_INTERVAL = 5000          // 대표 사진 전환 주기 (ms)
const SLIDE_COUNT = 8                // 최근 갤러리 앨범 몇 개의 대표 사진을 보여줄지
const FALLBACK_SLIDE = { key: 'lab', src: '/images/databaseLAB.png' }

/**
 * 메인 비주얼 배경: 최근 갤러리 앨범의 대표 사진을 5초마다 교차 전환합니다.
 * 갤러리에 사진이 없으면 연구실 기본 이미지를 보여줍니다.
 * 마우스를 올리거나 키보드로 포커스하면, 또는 탭이 보이지 않으면 멈춥니다.
 */
function useHeroSlides() {
    const [slides, setSlides] = useState(null)

    useEffect(() => {
        const ctrl = new AbortController()
        api(`/gallery?limit=${SLIDE_COUNT}`, { signal: ctrl.signal })
            .then(({ items }) => {
                const covers = items
                    .filter((p) => p.cover)
                    .map((p) => ({ key: `g${p.id}`, src: p.cover.url, title: p.title, to: `/gallery/${p.id}` }))
                setSlides(covers.length ? covers : [FALLBACK_SLIDE])
            })
            .catch((e) => e.name !== 'AbortError' && setSlides([FALLBACK_SLIDE]))
        return () => ctrl.abort()
    }, [])

    return slides
}

function HeroSlides({ slides, index }) {
    const reduceMotion = useReducedMotion()
    const slide = slides[index]

    // 다음 사진을 미리 받아 두어 전환할 때 바로 보이도록
    useEffect(() => {
        if (slides.length > 1) new Image().src = slides[(index + 1) % slides.length].src
    }, [slides, index])

    return (
        <AnimatePresence initial={false}>
            <Motion.img
                key={slide.key}
                className="home_slide"
                src={slide.src}
                alt=""
                initial={{ opacity: 0, scale: reduceMotion ? 1 : 1.06 }}
                animate={{
                    opacity: 1,
                    scale: 1,
                    transition: { opacity: { duration: 1.2 }, scale: { duration: SLIDE_INTERVAL / 1000 + 1.5, ease: 'linear' } },
                }}
                exit={{ opacity: 0, transition: { duration: 1.2 } }}
            />
        </AnimatePresence>
    )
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

    const slides = useHeroSlides()
    const [slideIndex, setSlideIndex] = useState(0)
    const [paused, setPaused] = useState(false)
    const slideCount = slides?.length ?? 0

    // 5초마다 다음 사진 (사진이 2장 이상이고, 멈춤 상태가 아니며, 탭이 보일 때만)
    useEffect(() => {
        if (slideCount < 2 || paused) return
        const timer = setInterval(() => {
            if (!document.hidden) setSlideIndex((i) => (i + 1) % slideCount)
        }, SLIDE_INTERVAL)
        return () => clearInterval(timer)
    }, [slideCount, paused, slideIndex])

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
            {/* 1. 메인 비주얼 : 화면 너비 가득 찬 직사각형, 배경은 최근 갤러리 대표 사진 */}
            <Motion.figure
                className="home_hero"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 1.2 } }}
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
            >
                <div className="home_slides" aria-hidden="true">
                    {slides && <HeroSlides slides={slides} index={slideIndex % slides.length} />}
                </div>

                <figcaption className="home_hero-caption">
                    <span className="home_hero-eyebrow">DATABASE &amp; APPLICATION SYSTEM LAB</span>
                    <h1 className="home_title">데이터베이스 연구실</h1>
                    <p className="home_desc">데이터베이스 기술 기반의 응용 시스템을 연구하고 개발합니다.</p>
                    <div className="home_hero-actions">
                        <Link to="/intro" className="home_btn home_btn--light">연구실 소개</Link>
                        <Link to="/projects" className="home_btn home_btn--line">프로젝트 보기</Link>
                    </div>
                </figcaption>

                {slideCount > 1 && (
                    <div className="home_slide-nav">
                        {slides[slideIndex % slideCount].to && (
                            <Link to={slides[slideIndex % slideCount].to} className="home_slide-title">
                                {slides[slideIndex % slideCount].title}
                            </Link>
                        )}
                        <div className="home_slide-dots" role="group" aria-label="대표 사진 선택">
                            {slides.map((sl, i) => (
                                <button
                                    key={sl.key}
                                    type="button"
                                    className={i === slideIndex % slideCount ? 'is-active' : ''}
                                    aria-label={`${i + 1}번째 사진${sl.title ? ` (${sl.title})` : ''}`}
                                    aria-current={i === slideIndex % slideCount ? 'true' : undefined}
                                    onClick={() => setSlideIndex(i)}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </Motion.figure>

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
                                                {p.thumbnail ? <img src={p.thumbnail} alt="" /> : <CategoryIcon category={mainCategory(p.categories)} />}
                                            </span>
                                            <span className="home_project-text">
                                                <strong>{p.title}</strong>
                                                <small>
                                                    {categoryLabels(p.categories)}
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
