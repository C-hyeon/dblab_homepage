import { useEffect, useState } from 'react'
import { FaImage } from 'react-icons/fa'
import { uploadImage } from '../api/client'
import Dropzone from './Dropzone'
import ImageCropModal from './ImageCropModal'

const ACCEPT = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
const MAX_MB = 10

const HINTS = {
    profile: '선택 후 정사각형 영역 지정',
    thumbnail: '최대 1280px 로 자동 조정',
}

/**
 * 이미지 업로드 필드: 이미지를 영역에 끌어다 놓거나 '이미지 선택'으로 고르면 서버에 업로드하고 URL 을 onChange 로 전달합니다.
 * purpose: 'profile'(프로필 사진) | 'thumbnail'(프로젝트 대표 이미지) — 서버의 크기 조정 방식이 달라집니다.
 * 프로필 사진은 업로드 전에 자르기 창에서 보여줄 정사각형 영역을 직접 고릅니다.
 */
export default function ImageField({ label, value, onChange, fallback, shape = 'square', purpose = 'profile' }) {
    const [uploading, setUploading] = useState(false)
    const [error, setError] = useState('')
    const [cropSrc, setCropSrc] = useState('')   // 자르기 중인 원본 (object URL)

    // 자르기 창을 닫거나 컴포넌트가 사라지면 임시 URL 해제
    useEffect(() => () => cropSrc && URL.revokeObjectURL(cropSrc), [cropSrc])

    async function upload(file) {
        setError('')
        setUploading(true)
        try {
            onChange(await uploadImage(file, purpose))
            return true
        } catch (err) {
            setError(err.message)
            return false
        } finally {
            setUploading(false)
        }
    }

    function handleFiles([file]) {
        if (!file) return
        if (!ACCEPT.includes(file.type)) return setError('jpg · png · gif · webp 이미지만 올릴 수 있습니다.')
        if (file.size > MAX_MB * 1024 * 1024) return setError(`이미지는 ${MAX_MB}MB 이하만 올릴 수 있습니다.`)
        if (purpose === 'profile') {
            setError('')
            setCropSrc(URL.createObjectURL(file))
        } else {
            upload(file)
        }
    }

    async function handleCropped(file) {
        // 업로드에 실패하면 자르기 창을 닫고 필드 아래에 오류를 보여줍니다.
        await upload(file)
        setCropSrc('')
    }

    const preview = value || fallback

    return (
        <div className="ui-field">
            <span className="ui-label">{label}</span>
            <Dropzone
                className="ui-image"
                accept={ACCEPT.join(',')}
                clickable={false}
                disabled={uploading}
                onFiles={handleFiles}
            >
                {({ dragging, open }) => (
                    <>
                        {preview ? (
                            <img className={`ui-image_preview ui-image_preview--${shape}`} src={preview} alt="" />
                        ) : (
                            <div className={`ui-image_preview ui-image_preview--${shape} ui-image_preview--empty`}>
                                <FaImage aria-hidden="true" />
                                <span>끌어다 놓기</span>
                            </div>
                        )}
                        <div className="ui-image_actions">
                            <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={open} disabled={uploading}>
                                {uploading ? '업로드 중…' : '이미지 선택'}
                            </button>
                            {value && !uploading && (
                                <button type="button" className="ui-btn ui-btn--text ui-btn--sm" onClick={() => onChange('')}>
                                    제거
                                </button>
                            )}
                            <small className="ui-hint">
                                이미지를 이 영역에 끌어다 놓아도 됩니다 · jpg · png · gif · webp, {MAX_MB}MB 이하 · {HINTS[purpose]}
                            </small>
                        </div>
                        {dragging && <span className="ui-drop_overlay">여기에 놓으면 {value ? '이미지가 바뀝니다' : '업로드됩니다'}</span>}
                    </>
                )}
            </Dropzone>
            {error && <p className="ui-error">{error}</p>}

            {/* key: 새 파일마다 확대·위치 상태를 초기화 */}
            <ImageCropModal key={cropSrc} src={cropSrc} onCancel={() => setCropSrc('')} onConfirm={handleCropped} />
        </div>
    )
}
