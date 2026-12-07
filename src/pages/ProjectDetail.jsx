import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FaDownload, FaExternalLinkAlt, FaEye, FaGithub, FaPaperclip } from 'react-icons/fa'
import { api } from '../api/client'
import { CATEGORY_LABEL, DEFAULT_PHOTO, formatDate, formatPeriod, splitTags } from '../constants/project'
import { attachmentUrl, formatSize } from '../constants/attachments'
import CategoryIcon from '../components/CategoryIcon'
import Comments from '../components/Comments'
import PostReactions from '../components/PostReactions'
import FileIcon from '../components/FileIcon'
import useTitle from '../hooks/useTitle'
import useAuth from '../hooks/useAuth'
import '../styles/project.scss'

export default function ProjectDetail() {
    const { id } = useParams()
    const navigate = useNavigate()
    const { user, loading: authLoading } = useAuth()
    const [project, setProject] = useState(null)
    const [error, setError] = useState('')
    const [deleting, setDeleting] = useState(false)

    useTitle(project ? `${project.title} | DATABASE LAB` : 'PROJECT | DATABASE LAB')

    // 로그인 확인이 끝난 뒤 조회해야 수정 권한(canEdit)이 정확하고, 조회수도 한 번만 올라갑니다.
    useEffect(() => {
        if (authLoading) return
        const ctrl = new AbortController()
        api(`/projects/${id}?view=1`, { signal: ctrl.signal })
            .then(({ project }) => setProject(project))
            .catch((err) => err.name !== 'AbortError' && setError(err.message))
        return () => ctrl.abort()
    }, [id, user?.id, authLoading])

    async function handleDelete() {
        if (!window.confirm('이 프로젝트를 삭제하시겠습니까?')) return
        setDeleting(true)
        try {
            await api(`/projects/${id}`, { method: 'DELETE' })
            navigate('/projects', { replace: true })
        } catch (err) {
            window.alert(err.message)
            setDeleting(false)
        }
    }

    if (error) {
        return (
            <section className="project">
                <p className="ui-status ui-status--error">{error}</p>
                <Link className="ui-link" to="/projects">← 목록으로</Link>
            </section>
        )
    }
    if (!project) return <p className="ui-status">불러오는 중…</p>

    const tags = splitTags(project.techStack)
    const period = formatPeriod(project.startDate, project.endDate)

    return (
        <article className="project">
            <Link className="ui-link project_back" to="/projects">← 프로젝트 목록</Link>

            <header className="project_header">
                <div className="project_categories">
                    {project.categories.map((c) => (
                        <Link key={c} to={`/projects?category=${c}`} className="ui-badge project_category">
                            <CategoryIcon category={c} /> {CATEGORY_LABEL[c]}
                        </Link>
                    ))}
                </div>
                <h1 className="project_title">{project.title}</h1>
                {project.summary && <p className="project_summary">{project.summary}</p>}
                <p className="project_byline">
                    {project.authorName ? `작성자 ${project.authorName}` : '작성자 정보 없음'}
                    <span>·</span>
                    {formatDate(project.createdAt)}
                    <span>·</span>
                    <FaEye aria-hidden="true" /> {project.viewCount}
                </p>

                {(project.canEdit || project.canDelete) && (
                    <div className="project_actions">
                        {project.canEdit && <Link to={`/projects/${project.id}/edit`} className="ui-btn ui-btn--sm">수정</Link>}
                        {project.canDelete && (
                            <button type="button" className="ui-btn ui-btn--danger ui-btn--sm" onClick={handleDelete} disabled={deleting}>
                                삭제
                            </button>
                        )}
                    </div>
                )}
            </header>

            <div className="project_layout">
                <div className="project_main">
                    {project.thumbnail && <img className="project_thumb" src={project.thumbnail} alt={`${project.title} 대표 이미지`} />}
                    {project.content ? (
                        <div className="project_content">{project.content}</div>
                    ) : (
                        <p className="ui-empty">등록된 상세 내용이 없습니다.</p>
                    )}

                    {project.attachments?.length > 0 && (
                        <section className="project_files" aria-labelledby="project-files-title">
                            <h2 id="project-files-title">
                                <FaPaperclip aria-hidden="true" /> 첨부파일 <span className="ui-count">{project.attachments.length}</span>
                            </h2>
                            <ul className="ui-files">
                                {project.attachments.map((a) => (
                                    <li key={a.id} className="ui-files_item">
                                        <a className="ui-files_link" href={attachmentUrl(a.id)} download={a.name} title={`${a.name} 내려받기`}>
                                            <FileIcon name={a.name} />
                                            <span className="ui-files_name">{a.name}</span>
                                            <span className="ui-files_size">{formatSize(a.size)}</span>
                                            <FaDownload className="ui-files_download" aria-hidden="true" />
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    <div className="project_interactions">
                        <PostReactions type="project" postId={project.id} />
                        <Comments type="project" postId={project.id} />
                    </div>
                </div>

                <aside className="project_side">
                    <dl className="project_meta">
                        {period && (
                            <>
                                <dt>진행 기간</dt>
                                <dd>{period}</dd>
                            </>
                        )}
                        {tags.length > 0 && (
                            <>
                                <dt>기술 스택</dt>
                                <dd><ul className="ui-tags">{tags.map((t) => <li key={t}>{t}</li>)}</ul></dd>
                            </>
                        )}
                        {(project.githubUrl || project.demoUrl) && (
                            <>
                                <dt>링크</dt>
                                <dd className="project_links">
                                    {project.githubUrl && (
                                        <a href={project.githubUrl} target="_blank" rel="noreferrer"><FaGithub /> GitHub</a>
                                    )}
                                    {project.demoUrl && (
                                        <a href={project.demoUrl} target="_blank" rel="noreferrer"><FaExternalLinkAlt /> 데모</a>
                                    )}
                                </dd>
                            </>
                        )}
                        <dt>참여 멤버</dt>
                        <dd>
                            {project.members.length === 0 ? (
                                <span className="ui-hint">없음</span>
                            ) : (
                                <ul className="project_members">
                                    {project.members.map((m) => (
                                        <li key={m.id}>
                                            <Link to={`/projects?member=${m.id}`} title={`${m.name}의 프로젝트 보기`}>
                                                <img src={m.photo || DEFAULT_PHOTO} alt="" />
                                                <span>{m.name}</span>
                                                <small>{m.position}</small>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </dd>
                    </dl>
                </aside>
            </div>
        </article>
    )
}
