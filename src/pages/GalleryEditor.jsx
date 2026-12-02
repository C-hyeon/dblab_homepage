import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FaChevronLeft, FaChevronRight, FaCloudUploadAlt, FaRedo, FaTimes } from 'react-icons/fa'
import { api, uploadImageInfo } from '../api/client'
import useTitle from '../hooks/useTitle'
import '../styles/gallery.scss'

const MAX_PHOTOS = 30
const MAX_MB = 10
const ACCEPT = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
const CONCURRENCY = 3

let seq = 0
const nextKey = () => `p${++seq}`

/** 갤러리 등록(/gallery/new) · 수정(/gallery/:id/edit) — 랩원 이상, 수정은 본인 글(관리자는 모든 글) */
export default function GalleryEditor() {
    const { id } = useParams()
    const isEdit = Boolean(id)
    useTitle(isEdit ? 'EDIT GALLERY | DATABASE LAB' : 'NEW GALLERY | DATABASE LAB')
    const navigate = useNavigate()

    const [title, setTitle] = useState('')
    // { key, status: 'uploading' | 'done' | 'error', preview, url, file, error }
    const [items, setItems] = useState([])
    const [loading, setLoading] = useState(isEdit)
    const [loadError, setLoadError] = useState('')
    const [notice, setNotice] = useState('')
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)
    const [dragging, setDragging] = useState(false)

    const inputRef = useRef(null)
    const dragDepth = useRef(0)
    const objectUrls = useRef(new Set())
    const itemsRef = useRef(items)
    useEffect(() => { itemsRef.current = items })

    // 수정: 기존 사진 불러오기
    useEffect(() => {
        if (!isEdit) return
        const ctrl = new AbortController()
        api(`/gallery/${id}`, { signal: ctrl.signal })
            .then(({ post }) => {
                if (!post.canEdit) throw new Error('본인이 올린 글만 수정할 수 있습니다.')
                setTitle(post.title)
                setItems(post.photos.map((p) => ({ key: nextKey(), status: 'done', preview: p.thumbUrl, url: p.url })))
                setLoading(false)
            })
            .catch((err) => err.name !== 'AbortError' && setLoadError(err.message))
        return () => ctrl.abort()
    }, [id, isEdit])

    // 미리보기용 임시 URL 해제
    useEffect(() => {
        const urls = objectUrls.current
        return () => urls.forEach((u) => URL.revokeObjectURL(u))
    }, [])

    // 업로드 영역 밖에 파일을 떨어뜨려도 브라우저가 파일을 열어 페이지를 벗어나지 않도록
    useEffect(() => {
        const block = (e) => {
            if (e.dataTransfer?.types?.includes('Files')) e.preventDefault()
        }
        window.addEventListener('dragover', block)
        window.addEventListener('drop', block)
        return () => {
            window.removeEventListener('dragover', block)
            window.removeEventListener('drop', block)
        }
    }, [])

    const patch = (key, next) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...next } : it)))

    async function uploadOne(item) {
        patch(item.key, { status: 'uploading', error: '' })
        try {
            const { url } = await uploadImageInfo(item.file, 'gallery')
            patch(item.key, { status: 'done', url })
        } catch (err) {
            patch(item.key, { status: 'error', error: err.message })
        }
    }

    /** 동시에 CONCURRENCY 장씩 업로드 (삭제된 항목은 건너뜀) */
    async function uploadAll(queue) {
        const work = [...queue]
        const worker = async () => {
            while (work.length) {
                const item = work.shift()
                if (itemsRef.current.some((it) => it.key === item.key)) await uploadOne(item)
            }
        }
        await Promise.all(Array.from({ length: Math.min(CONCURRENCY, work.length) }, worker))
    }

    function addFiles(fileList) {
        const files = Array.from(fileList ?? [])
        if (!files.length) return
        const skipped = []
        const room = MAX_PHOTOS - itemsRef.current.length
        const accepted = []

        for (const file of files) {
            if (!ACCEPT.includes(file.type)) skipped.push(`${file.name}: jpg·png·gif·webp 만 올릴 수 있습니다.`)
            else if (file.size > MAX_MB * 1024 * 1024) skipped.push(`${file.name}: ${MAX_MB}MB 이하만 올릴 수 있습니다.`)
            else if (accepted.length >= room) skipped.push(`${file.name}: 한 앨범에 최대 ${MAX_PHOTOS}장까지 올릴 수 있습니다.`)
            else accepted.push(file)
        }

        const added = accepted.map((file) => {
            const preview = URL.createObjectURL(file)
            objectUrls.current.add(preview)
            return { key: nextKey(), status: 'uploading', preview, file }
        })
        setNotice(skipped.join('\n'))
        setError('')
        if (!added.length) return
        setItems((list) => [...list, ...added])
        itemsRef.current = [...itemsRef.current, ...added]
        uploadAll(added)
    }

    function remove(key) {
        setItems((list) => list.filter((it) => it.key !== key))
    }

    function move(key, d) {
        setItems((list) => {
            const i = list.findIndex((it) => it.key === key)
            const j = i + d
            if (i < 0 || j < 0 || j >= list.length) return list
            const next = [...list]
            ;[next[i], next[j]] = [next[j], next[i]]
            return next
        })
    }

    /* ---------- 드래그 앤 드롭 ---------- */
    const hasFiles = (e) => e.dataTransfer?.types?.includes('Files')
    const onDragEnter = (e) => {
        if (!hasFiles(e)) return
        e.preventDefault()
        dragDepth.current += 1
        setDragging(true)
    }
    const onDragOver = (e) => {
        if (!hasFiles(e)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
    }
    const onDragLeave = (e) => {
        if (!hasFiles(e)) return
        dragDepth.current = Math.max(0, dragDepth.current - 1)
        if (dragDepth.current === 0) setDragging(false)
    }
    const onDrop = (e) => {
        if (!hasFiles(e)) return
        e.preventDefault()
        dragDepth.current = 0
        setDragging(false)
        addFiles(e.dataTransfer.files)
    }

    const uploading = items.some((it) => it.status === 'uploading')
    const failed = items.some((it) => it.status === 'error')

    async function handleSubmit(e) {
        e.preventDefault()
        setError('')
        if (!title.trim()) return setError('제목을 입력해주세요.')
        if (!items.length) return setError('사진을 한 장 이상 올려주세요.')
        if (uploading) return setError('사진 업로드가 끝난 뒤 저장해주세요.')
        if (failed) return setError('업로드에 실패한 사진을 다시 시도하거나 삭제해주세요.')

        setSaving(true)
        try {
            const body = { title: title.trim(), images: items.map((it) => it.url) }
            const { post } = await api(isEdit ? `/gallery/${id}` : '/gallery', { method: isEdit ? 'PUT' : 'POST', body })
            navigate(`/gallery/${post.id}`, { replace: true })
        } catch (err) {
            setError(err.message)
            setSaving(false)
        }
    }

    if (loadError) {
        return (
            <section className="gallery gallery--narrow">
                <p className="ui-status ui-status--error">{loadError}</p>
                <p className="ui-status"><Link to="/gallery" className="ui-link">← 갤러리로</Link></p>
            </section>
        )
    }
    if (loading) return <p className="ui-status">불러오는 중…</p>

    return (
        <section className="gallery gallery--narrow">
            <h1>{isEdit ? '앨범 수정' : '사진 올리기'}</h1>

            <form className="ui-panel ui-form" onSubmit={handleSubmit} noValidate>
                <label className="ui-field">
                    <span className="ui-label">제목 *</span>
                    <input
                        className="ui-input"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        maxLength={200}
                        placeholder="예) 2026 하계 MT"
                        required
                    />
                </label>

                <div className="ui-field">
                    <span className="ui-label">사진 * <small className="gallery-editor_count">{items.length} / {MAX_PHOTOS}</small></span>

                    <div
                        className={`gallery-drop${dragging ? ' is-dragging' : ''}`}
                        onDragEnter={onDragEnter}
                        onDragOver={onDragOver}
                        onDragLeave={onDragLeave}
                        onDrop={onDrop}
                        onClick={() => inputRef.current?.click()}
                    >
                        <FaCloudUploadAlt className="gallery-drop_icon" aria-hidden="true" />
                        <p className="gallery-drop_text">
                            <strong>사진을 여기로 끌어다 놓으세요</strong>
                            <span>또는</span>
                        </p>
                        <button
                            type="button"
                            className="ui-btn ui-btn--ghost ui-btn--sm"
                            onClick={(e) => {
                                e.stopPropagation()
                                inputRef.current?.click()
                            }}
                        >
                            파일 선택
                        </button>
                        <small className="ui-hint">jpg · png · gif · webp, 한 장당 {MAX_MB}MB 이하, 최대 {MAX_PHOTOS}장 · 여러 장 한 번에 선택 가능</small>
                        <input
                            ref={inputRef}
                            type="file"
                            accept={ACCEPT.join(',')}
                            multiple
                            hidden
                            onChange={(e) => {
                                addFiles(e.target.files)
                                e.target.value = ''
                            }}
                        />
                    </div>

                    {notice && <p className="ui-error gallery-editor_notice">{notice}</p>}

                    {items.length > 0 && (
                        <>
                            <p className="ui-hint gallery-editor_hint">첫 번째 사진이 목록에 보이는 대표 사진입니다. 화살표로 순서를 바꿀 수 있습니다.</p>
                            <ul className="gallery-editor_list">
                                {items.map((it, i) => (
                                    <li key={it.key} className={`gallery-editor_item is-${it.status}`}>
                                        <img src={it.preview} alt="" />
                                        {i === 0 && <span className="gallery-editor_cover">대표</span>}

                                        {it.status === 'uploading' && (
                                            <span className="gallery-editor_state"><span className="gallery-editor_spinner" aria-hidden="true" />업로드 중</span>
                                        )}
                                        {it.status === 'error' && (
                                            <span className="gallery-editor_state gallery-editor_state--error" title={it.error}>
                                                실패
                                                <button type="button" onClick={() => uploadOne(it)} aria-label="다시 시도"><FaRedo /> 다시</button>
                                            </span>
                                        )}

                                        <div className="gallery-editor_tools">
                                            <button type="button" onClick={() => move(it.key, -1)} disabled={i === 0} aria-label="앞으로">
                                                <FaChevronLeft />
                                            </button>
                                            <button type="button" onClick={() => move(it.key, 1)} disabled={i === items.length - 1} aria-label="뒤로">
                                                <FaChevronRight />
                                            </button>
                                            <button type="button" className="is-danger" onClick={() => remove(it.key)} aria-label="삭제">
                                                <FaTimes />
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </div>

                {error && <p className="ui-error">{error}</p>}

                <div className="ui-form_actions">
                    <button type="button" className="ui-btn ui-btn--ghost" onClick={() => navigate(-1)}>취소</button>
                    <button type="submit" className="ui-btn" disabled={saving || uploading}>
                        {saving ? '저장 중…' : uploading ? '업로드 중…' : isEdit ? '수정' : '등록'}
                    </button>
                </div>
            </form>
        </section>
    )
}
