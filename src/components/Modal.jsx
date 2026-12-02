import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion as Motion } from 'framer-motion'
import { FaTimes } from 'react-icons/fa'

// 모달 위에 모달(예: 정보 수정 → 사진 자르기)이 열릴 때 ESC 가 맨 위 모달만 닫도록 열린 순서를 기억합니다.
const openStack = []

/** 공용 모달 (ESC/배경 클릭으로 닫기, 열려 있는 동안 스크롤 잠금) */
export default function Modal({ open, onClose, title, children, wide = false, className = '' }) {
    const onCloseRef = useRef(onClose)
    useEffect(() => { onCloseRef.current = onClose })

    useEffect(() => {
        if (!open) return
        const token = {}
        openStack.push(token)
        const onKey = (e) => {
            if (e.key === 'Escape' && openStack.at(-1) === token) onCloseRef.current()
        }
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        window.addEventListener('keydown', onKey)
        return () => {
            openStack.splice(openStack.indexOf(token), 1)
            document.body.style.overflow = prevOverflow
            window.removeEventListener('keydown', onKey)
        }
    }, [open])

    return createPortal(
        <AnimatePresence>
            {open && (
                <Motion.div
                    className="ui-modal_backdrop"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onMouseDown={(e) => e.target === e.currentTarget && onClose()}
                >
                    <Motion.div
                        className={`ui-modal${wide ? ' ui-modal--wide' : ''}${className ? ` ${className}` : ''}`}
                        role="dialog"
                        aria-modal="true"
                        aria-label={title}
                        initial={{ y: 24, opacity: 0 }}
                        animate={{ y: 0, opacity: 1, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] } }}
                        exit={{ y: 24, opacity: 0, transition: { duration: 0.15 } }}
                    >
                        <header className="ui-modal_header">
                            <h2>{title}</h2>
                            <button type="button" className="ui-modal_close" onClick={onClose} aria-label="닫기">
                                <FaTimes />
                            </button>
                        </header>
                        <div className="ui-modal_body">{children}</div>
                    </Motion.div>
                </Motion.div>
            )}
        </AnimatePresence>,
        document.body,
    )
}
