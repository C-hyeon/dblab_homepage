import { useCallback, useState } from 'react'
import Cropper from 'react-easy-crop'
import { FaSearchMinus, FaSearchPlus } from 'react-icons/fa'
import Modal from './Modal'

const OUTPUT_SIZE = 800     // 서버에서 다시 400×400 으로 줄이므로 여유 있게 만듭니다.
const MIN_ZOOM = 0.5        // 1 보다 작으면 사진 전체가 들어오도록 축소(빈 곳은 흰색)
const MAX_ZOOM = 3

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = () => reject(new Error('이미지를 불러올 수 없습니다.'))
        img.src = src
    })
}

/** 선택한 영역(원본 픽셀 기준)을 정사각형 jpeg 로 잘라냅니다. 영역이 사진 밖으로 나가면 흰색으로 채웁니다. */
async function cropToBlob(src, area) {
    const img = await loadImage(src)
    const size = Math.min(OUTPUT_SIZE, Math.round(Math.max(area.width, 1)))
    const scale = size / area.width
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, size, size)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, -area.x * scale, -area.y * scale, img.naturalWidth * scale, img.naturalHeight * scale)
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('이미지를 만들 수 없습니다.'))), 'image/jpeg', 0.92)
    })
}

/**
 * 프로필 사진 자르기 모달.
 * 드래그로 위치를 옮기고 슬라이더/휠로 확대·축소한 뒤, 정사각형으로 잘라 File 로 돌려줍니다.
 */
export default function ImageCropModal({ src, onCancel, onConfirm }) {
    const [crop, setCrop] = useState({ x: 0, y: 0 })
    const [zoom, setZoom] = useState(1)
    const [area, setArea] = useState(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const onCropComplete = useCallback((_, pixels) => setArea(pixels), [])

    async function handleConfirm() {
        if (!area) return
        setBusy(true)
        setError('')
        try {
            const blob = await cropToBlob(src, area)
            await onConfirm(new File([blob], 'profile.jpg', { type: 'image/jpeg' }))
        } catch (err) {
            setError(err.message)
            setBusy(false)
        }
    }

    const step = (d) => setZoom((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +(z + d).toFixed(2))))

    return (
        <Modal open={Boolean(src)} onClose={busy ? () => {} : onCancel} title="사진 영역 선택" className="ui-crop-modal">
            <div className="ui-crop">
                <div className="ui-crop_area">
                    {src && (
                        <Cropper
                            image={src}
                            crop={crop}
                            zoom={zoom}
                            minZoom={MIN_ZOOM}
                            maxZoom={MAX_ZOOM}
                            aspect={1}
                            restrictPosition={zoom >= 1}
                            objectFit="contain"
                            showGrid={false}
                            zoomSpeed={0.2}
                            onCropChange={setCrop}
                            onZoomChange={setZoom}
                            onCropComplete={onCropComplete}
                        />
                    )}
                </div>

                <div className="ui-crop_zoom">
                    <button type="button" className="ui-icon-btn" onClick={() => step(-0.1)} aria-label="축소">
                        <FaSearchMinus />
                    </button>
                    <input
                        type="range"
                        min={MIN_ZOOM}
                        max={MAX_ZOOM}
                        step={0.01}
                        value={zoom}
                        onChange={(e) => setZoom(Number(e.target.value))}
                        aria-label="확대/축소"
                    />
                    <button type="button" className="ui-icon-btn" onClick={() => step(0.1)} aria-label="확대">
                        <FaSearchPlus />
                    </button>
                </div>
                <p className="ui-hint ui-crop_hint">
                    사진을 끌어서 위치를 옮기고, 슬라이더로 크기를 조절하세요. 사진 전체를 넣으려면 축소하세요.
                </p>
                {error && <p className="ui-error">{error}</p>}

                <div className="ui-crop_actions">
                    <button type="button" className="ui-btn ui-btn--ghost" onClick={onCancel} disabled={busy}>취소</button>
                    <button type="button" className="ui-btn" onClick={handleConfirm} disabled={busy || !area}>
                        {busy ? '업로드 중…' : '적용'}
                    </button>
                </div>
            </div>
        </Modal>
    )
}
