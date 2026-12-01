import { useId, useState } from 'react'
import { uploadImage } from '../api/client'

/** 이미지 업로드 필드: 파일 선택 즉시 서버에 업로드하고 URL 을 onChange 로 전달합니다. */
export default function ImageField({ label, value, onChange, fallback, shape = 'square' }) {
    const inputId = useId()
    const [uploading, setUploading] = useState(false)
    const [error, setError] = useState('')

    async function handleFile(e) {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return
        setError('')
        setUploading(true)
        try {
            onChange(await uploadImage(file))
        } catch (err) {
            setError(err.message)
        } finally {
            setUploading(false)
        }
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
                    <small className="ui-hint">jpg · png · gif · webp, 5MB 이하</small>
                </div>
            </div>
            {error && <p className="ui-error">{error}</p>}
        </div>
    )
}
