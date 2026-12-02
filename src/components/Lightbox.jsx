import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { FaChevronLeft, FaChevronRight, FaTimes } from 'react-icons/fa'

/**
 * 사진 크게 보기.
 * ← / → 키·버튼·좌우 스와이프로 이동, ESC·배경 클릭으로 닫기.
 * index 가 null 이면 닫힌 상태입니다.
 */
export default function Lightbox({ photos, index, onIndexChange, onClose, title }) {
    const open = index !== null && index !== undefined && photos[index]
    const touchX = useRef(null)
    const closeRef = useRef(null)
    const count = photos.length

    const go = (d) => onIndexChange((index + d + count) % count)

    // 키보드 조작 + 스크롤 잠금
    useEffect(() => {
        if (!open) return
        const onKey = (e) => {
            if (e.key === 'Escape') onClose()
            else if (e.key === 'ArrowLeft' && count > 1) onIndexChange((i) => (i - 1 + count) % count)
            else if (e.key === 'ArrowRight' && count > 1) onIndexChange((i) => (i + 1) % count)
        }
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        window.addEventListener('keydown', onKey)
        closeRef.current?.focus()
        return () => {
            document.body.style.overflow = prevOverflow
            window.removeEventListener('keydown', onKey)
        }
    }, [open, count, onClose, onIndexChange])

    // 이웃 사진 미리 불러오기 (넘길 때 바로 보이도록)
    useEffect(() => {
        if (!open || count < 2) return
        for (const d of [-1, 1]) new Image().src = photos[(index + d + count) % count].url
    }, [open, index, count, photos])

    if (!open) return null
    const photo = photos[index]

    return createPortal(
        <div
            className="lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`${title} 사진 ${index + 1} / ${count}`}
            onClick={(e) => e.target === e.currentTarget && onClose()}
            onTouchStart={(e) => { touchX.current = e.touches[0].clientX }}
            onTouchEnd={(e) => {
                if (touchX.current === null || count < 2) return
                const dx = e.changedTouches[0].clientX - touchX.current
                touchX.current = null
                if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
            }}
        >
            <div className="lightbox_top">
                <span className="lightbox_counter">{index + 1} / {count}</span>
                <button ref={closeRef} type="button" className="lightbox_btn" onClick={onClose} aria-label="닫기">
                    <FaTimes />
                </button>
            </div>

            {count > 1 && (
                <button type="button" className="lightbox_btn lightbox_nav lightbox_nav--prev" onClick={() => go(-1)} aria-label="이전 사진">
                    <FaChevronLeft />
                </button>
            )}

            <img
                key={photo.id}
                className="lightbox_img"
                src={photo.url}
                width={photo.width}
                height={photo.height}
                alt={`${title} 사진 ${index + 1}`}
                onClick={(e) => e.stopPropagation()}
            />

            {count > 1 && (
                <button type="button" className="lightbox_btn lightbox_nav lightbox_nav--next" onClick={() => go(1)} aria-label="다음 사진">
                    <FaChevronRight />
                </button>
            )}
        </div>,
        document.body,
    )
}
