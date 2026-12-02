import { useEffect, useId, useState } from 'react'
import { uploadImage } from '../api/client'
import ImageCropModal from './ImageCropModal'

const HINTS = {
    profile: '선택 후 정사각형 영역 지정',
    thumbnail: '최대 1280px 로 자동 조정',
}

/**
 * 이미지 업로드 필드: 파일을 선택하면 서버에 업로드하고 URL 을 onChange 로 전달합니다.
 * purpose: 'profile'(프로필 사진) | 'thumbnail'(프로젝트 대표 이미지) — 서버의 크기 조정 방식이 달라집니다.
 * 프로필 사진은 업로드 전에 자르기 창에서 보여줄 정사각형 영역을 직접 고릅니다.
 */
export default function ImageField({ label, value, onChange, fallback, shape = 'square', purpose = 'profile' }) {
    const inputId = useId()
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

    function handleFile(e) {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return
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
            <div className="ui-image">
                {preview ? (
                    <img className={`ui-image_preview ui-image_preview--${shape}`} src={preview} alt="" />
                ) : (
                    <div className={`ui-image_preview ui-image_preview--${shape} ui-image_preview--empty`}>없음</div>
                )}
                <div className="ui-image_actions">
                    <label htmlFor={inputId} className="ui-btn ui-btn--ghost ui-btn--sm">
                        {uploading ? '업로드 중…' : '이미지 선택'}
                    </label>
                    <input
                        id={inputId}
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        onChange={handleFile}
                        disabled={uploading}
                        hidden
                    />
                    {value && (
                        <button type="button" className="ui-btn ui-btn--text ui-btn--sm" onClick={() => onChange('')}>
                            제거
                        </button>
                    )}
                    <small className="ui-hint">jpg · png · gif · webp, 10MB 이하 · {HINTS[purpose]}</small>
                </div>
            </div>
            {error && <p className="ui-error">{error}</p>}

            {/* key: 새 파일마다 확대·위치 상태를 초기화 */}
            <ImageCropModal key={cropSrc} src={cropSrc} onCancel={() => setCropSrc('')} onConfirm={handleCropped} />
        </div>
    )
}
