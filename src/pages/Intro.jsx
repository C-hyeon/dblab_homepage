import { Link } from 'react-router-dom'
import { motion as Motion } from 'framer-motion'
import { FaArrowRight, FaBullhorn, FaDatabase, FaFolderOpen, FaMapMarkerAlt, FaUsers } from 'react-icons/fa'
import { AREAS, GOALS, STEPS } from '../constants/research'
import ResearchIcon from '../components/ResearchIcon'
import useTitle from '../hooks/useTitle'
import '../styles/intro.scss'

const LINKS = [
    { to: '/members', icon: <FaUsers />, title: '멤버', desc: '지도교수님과 연구실 멤버를 소개합니다.' },
    { to: '/projects', icon: <FaFolderOpen />, title: '프로젝트', desc: '연구실에서 진행한 프로젝트를 모아봅니다.' },
    { to: '/notices', icon: <FaBullhorn />, title: '공지사항', desc: '연구실 소식과 안내 사항을 확인합니다.' },
    { to: '/etc', icon: <FaMapMarkerAlt />, title: '위치 · 랩원 모집', desc: '연구실 위치와 랩원 모집 안내를 확인합니다.' },
]

// 스크롤해서 화면에 들어올 때 아래에서 위로 나타나는 효과
const reveal = {
    initial: { y: 24, opacity: 0 },
    whileInView: { y: 0, opacity: 1 },
    viewport: { once: true, amount: 0.2 },
    transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
}

export default function Intro() {
    useTitle('ABOUT | DATABASE LAB')

    return (
        <section className="intro">
            {/* 1. 연구실 소개 */}
            <Motion.header
                className="intro_hero"
                initial={{ y: -30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            >
                <img className="intro_hero-logo" src="/DBLABlogo.png" alt="Database Lab 로고" />
                <div className="intro_hero-text">
                    <span className="intro_eyebrow">DATABASE &amp; APPLICATION SYSTEM LAB</span>
                    <h1 className="intro_title">데이터베이스 연구실</h1>
                    <p className="intro_lead">
                        데이터베이스 연구실은 <strong>데이터베이스 기술 기반의 응용 시스템</strong>을 연구하고 개발하는 곳입니다.
                    </p>
                    <p>
                        데이터는 모든 소프트웨어의 중심에 있습니다. 저희 연구실은 데이터를 어떻게 저장하고, 연결하고,
                        안전하게 활용할 것인가에 대한 고민에서 출발하여 게임 · VR, 웹, 정보보안 등 다양한 분야의 기술을
                        데이터베이스와 결합한 <strong>융복합 응용 시스템</strong>을 만드는 것을 목표로 합니다.
                    </p>
                    <p>
                        이론 학습에 그치지 않고 실제로 동작하는 시스템을 직접 설계하고 구현하며, 그 과정에서 얻은 경험과
                        결과물을 프로젝트로 정리하여 함께 성장합니다.
                    </p>
                </div>
            </Motion.header>

            {/* 2. 연구 목표 */}
            <Motion.section className="intro_section" {...reveal}>
                <h2 className="intro_section-title">연구 목표</h2>
                <p className="intro_section-desc">
                    데이터베이스 기반의 응용 시스템에 다양한 융복합 기술을 활용하는 것, 그것이 저희 연구실이 추구하는 방향입니다.
                </p>
                <div className="intro_goals">
                    {GOALS.map((g) => (
                        <article key={g.title} className="intro_goal">
                            <div className="intro_goal-icon"><ResearchIcon name={g.icon} /></div>
                            <h3>{g.title}</h3>
                            <p>{g.desc}</p>
                        </article>
                    ))}
                </div>
            </Motion.section>

            {/* 3. 연구 분야 구조 */}
            <Motion.section id="research" className="intro_section intro_anchor" {...reveal}>
                <h2 className="intro_section-title">연구 분야</h2>
                <p className="intro_section-desc">
                    세 가지 응용 분야가 데이터베이스라는 하나의 기반 위에서 서로 연결되어 있습니다.
                </p>

                <div className="intro_map" aria-hidden="true">
                    <div className="intro_map-top">
                        {AREAS.filter((a) => a.key !== 'database').map((a) => (
                            <a key={a.key} href={`#area-${a.key}`} className="intro_map-node">
                                <span className="intro_map-icon"><ResearchIcon name={a.icon} /></span>
                                {a.short}
                            </a>
                        ))}
                    </div>
                    <div className="intro_map-lines"><span /><span /><span /></div>
                    <a href="#area-database" className="intro_map-base">
                        <FaDatabase /> 데이터베이스 기반 응용 시스템
                    </a>
                </div>

                {/* 4. 연구 분야 상세 */}
                <div className="intro_areas">
                    {AREAS.map((a, i) => (
                        <Motion.article
                            key={a.key}
                            id={`area-${a.key}`}
                            className="intro_area"
                            {...reveal}
                            transition={{ ...reveal.transition, delay: 0.05 * i }}
                        >
                            <header className="intro_area-head">
                                <div className="intro_area-icon"><ResearchIcon name={a.icon} /></div>
                                <div>
                                    <span className="intro_area-sub">{a.subtitle}</span>
                                    <h3>{a.title}</h3>
                                </div>
                            </header>
                            <p className="intro_area-desc">{a.desc}</p>
                            <h4>주요 연구 내용</h4>
                            <ul className="intro_area-topics">
                                {a.topics.map((t) => <li key={t}>{t}</li>)}
                            </ul>
                            <div className="intro_area-foot">
                                <ul className="intro_area-tags">
                                    {a.tags.map((t) => <li key={t}>{t}</li>)}
                                </ul>
                                {a.projectCategory && (
                                    <Link className="intro_area-link" to={`/projects?category=${a.projectCategory}`}>
                                        관련 프로젝트 <FaArrowRight />
                                    </Link>
                                )}
                            </div>
                        </Motion.article>
                    ))}
                </div>
            </Motion.section>

            {/* 5. 연구 방식 */}
            <Motion.section className="intro_section" {...reveal}>
                <h2 className="intro_section-title">이렇게 연구합니다</h2>
                <p className="intro_section-desc">
                    모든 프로젝트는 데이터에서 시작해 실제로 동작하는 시스템으로 완성됩니다.
                </p>
                <ol className="intro_steps">
                    {STEPS.map((s) => (
                        <li key={s.no} className="intro_step">
                            <span className="intro_step-no">{s.no}</span>
                            <h3>{s.title}</h3>
                            <p>{s.desc}</p>
                        </li>
                    ))}
                </ol>
            </Motion.section>

            {/* 6. 더 알아보기 */}
            <Motion.section className="intro_section" {...reveal}>
                <h2 className="intro_section-title">더 알아보기</h2>
                <div className="intro_links">
                    {LINKS.map((l) => (
                        <Link key={l.to} to={l.to} className="intro_link">
                            <span className="intro_link-icon">{l.icon}</span>
                            <span className="intro_link-text">
                                <strong>{l.title}</strong>
                                <small>{l.desc}</small>
                            </span>
                            <FaArrowRight className="intro_link-arrow" aria-hidden="true" />
                        </Link>
                    ))}
                </div>
            </Motion.section>
        </section>
    )
}
