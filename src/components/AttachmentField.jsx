import { useEffect, useRef, useState } from 'react'
import { FaArrowDown, FaArrowUp, FaPaperclip, FaRedo, FaTimes } from 'react-icons/fa'
import { uploadAttachment } from '../api/client'
import {
    ATTACHMENT_ACCEPT, ATTACHMENT_EXTS, MAX_ATTACHMENTS, MAX_ATTACHMENT_MB, extOf, formatSize, nextFileKey,
} from '../constants/attachments'
import Dropzone from './Dropzone'
import FileIcon from './FileIcon'

const CONCURRENCY = 2


/**
 * 첨부파일 필드: 끌어다 놓거나 선택하면 바로 서버(첨부파일 폴더)에 올리고, 저장 시 items 의 id 를 보냅니다.
 * items: { key, status: 'uploading' | 'done' | 'error', id?, name, size, progress?, error?, file? }[]
 * setItems: useState 의 setter (함수형 업데이트 사용)
 */
export default function AttachmentField({ items, setItems }) {
    const [notice, setNotice] = useState('')
    const controllers = useRef(new Map())
    const itemsRef = useRef(items)
    useEffect(() => { itemsRef.current = items })

    // 페이지를 벗어나면 진행 중인 업로드 취소
    useEffect(() => {
        const map = controllers.current
        return () => map.forEach((c) => c.abort())
    }, [])

    const patch = (key, next) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...next } : it)))

    async function uploadOne(item) {
        const ctrl = new AbortController()
        controllers.current.set(item.key, ctrl)
        patch(item.key, { status: 'uploading', progress: 0, error: '' })
        try {
            const { attachment } = await uploadAttachment(item.file, {
                signal: ctrl.signal,
                onProgress: (progress) => patch(item.key, { progress }),
            })
            patch(item.key, { status: 'done', id: attachment.id, name: attachment.name, size: attachment.size, file: undefined })
        } catch (err) {
            if (err.name !== 'AbortError') patch(item.key, { status: 'error', error: err.message })
        } finally {
            controllers.current.delete(item.key)
        }
    }

    /** 동시에 CONCURRENCY 개씩 업로드 (기다리는 동안 삭제된 항목은 건너뜀) */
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

    function addFiles(files) {
        const skipped = []
        const accepted = []
        const room = MAX_ATTACHMENTS - itemsRef.current.length

        for (const file of files) {
            if (!ATTACHMENT_EXTS.includes(extOf(file.name))) skipped.push(`${file.name}: 올릴 수 없는 파일 형식입니다.`)
            else if (file.size > MAX_ATTACHMENT_MB * 1024 * 1024) skipped.push(`${file.name}: ${MAX_ATTACHMENT_MB}MB 이하만 올릴 수 있습니다.`)
            else if (file.size === 0) skipped.push(`${file.name}: 빈 파일입니다.`)
            else if (accepted.length >= room) skipped.push(`${file.name}: 첨부파일은 최대 ${MAX_ATTACHMENTS}개까지 올릴 수 있습니다.`)
            else accepted.push(file)
        }
        setNotice(skipped.join('\n'))
        if (!accepted.length) return

        const added = accepted.map((file) => ({ key: nextFileKey(), status: 'uploading', progress: 0, name: file.name, size: file.size, file }))
        setItems((list) => [...list, ...added])
        itemsRef.current = [...itemsRef.current, ...added]
        uploadAll(added)
    }

    function remove(key) {
        controllers.current.get(key)?.abort()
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

    const full = items.length >= MAX_ATTACHMENTS

    return (
        <div className="ui-field">
            <span className="ui-label">
                첨부파일 <small className="ui-files_count">{items.length} / {MAX_ATTACHMENTS}</small>
            </span>

            <Dropzone
                className="ui-drop--box ui-drop--compact"
                multiple
                accept={ATTACHMENT_ACCEPT}
                disabled={full}
                label="첨부파일 선택"
                onFiles={addFiles}
            >
                <FaPaperclip className="ui-drop_icon" aria-hidden="true" />
                <p className="ui-drop_text">
                    <strong>{full ? `최대 ${MAX_ATTACHMENTS}개까지 첨부했습니다` : '파일을 여기로 끌어다 놓거나 클릭해서 선택하세요'}</strong>
                    <span>pdf · hwp · docx · pptx · xlsx · zip 등, 파일당 {MAX_ATTACHMENT_MB}MB 이하 · 여러 개 한 번에 가능</span>
                </p>
            </Dropzone>

            {notice && <p className="ui-error ui-files_notice">{notice}</p>}

            {items.length > 0 && (
                <ul className="ui-files">
                    {items.map((it, i) => (
                        <li key={it.key} className={`ui-files_item is-${it.status}`}>
                            <FileIcon name={it.name} />
                            <span className="ui-files_name" title={it.name}>{it.name}</span>
                            <span className="ui-files_size">{formatSize(it.size)}</span>

                            {it.status === 'uploading' && (
                                <>
                                    <span className="ui-files_status">{it.progress ?? 0}%</span>
                                    <span className="ui-files_bar" style={{ width: `${it.progress ?? 0}%` }} aria-hidden="true" />
                                </>
                            )}
                            {it.status === 'error' && (
                                <span className="ui-files_failed" title={it.error}>
                                    {it.error || '업로드 실패'}
                                    <button type="button" onClick={() => uploadOne(it)}><FaRedo aria-hidden="true" /> 다시</button>
                                </span>
                            )}

                            <span className="ui-files_tools">
                                <button type="button" onClick={() => move(it.key, -1)} disabled={i === 0} aria-label={`${it.name} 위로`}>
                                    <FaArrowUp />
                                </button>
                                <button type="button" onClick={() => move(it.key, 1)} disabled={i === items.length - 1} aria-label={`${it.name} 아래로`}>
                                    <FaArrowDown />
                                </button>
                                <button type="button" className="is-danger" onClick={() => remove(it.key)} aria-label={`${it.name} 삭제`}>
                                    <FaTimes />
                                </button>
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}
