import { useEffect, useRef, useState } from 'react'

/**
 * 파일 끌어다 놓기(드래그 앤 드롭) + 클릭해서 선택하는 업로드 영역.
 * - onFiles(File[]) : 놓거나 선택한 파일 목록 (형식·용량 검사는 사용하는 쪽에서)
 * - clickable       : true 면 영역 전체가 버튼(클릭·Enter·Space 로 파일 선택 창)
 *                     false 면 놓기만 받고, 안쪽 버튼에서 children({ open }) 의 open() 을 호출
 * - children        : 요소 또는 ({ dragging, open }) => 요소
 */
export default function Dropzone({
    onFiles,
    accept,
    multiple = false,
    disabled = false,
    clickable = true,
    label,
    className = '',
    children,
}) {
    const inputRef = useRef(null)
    const depth = useRef(0)            // 안쪽 요소를 지날 때 dragenter/leave 가 반복되므로 깊이로 판단
    const [dragging, setDragging] = useState(false)

    // 영역 밖에 파일을 떨어뜨려도 브라우저가 파일을 열어 작성 중인 페이지를 벗어나지 않도록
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

    const open = () => {
        if (!disabled) inputRef.current?.click()
    }

    const hasFiles = (e) => e.dataTransfer?.types?.includes('Files')
    const handlers = {
        onDragEnter: (e) => {
            if (!hasFiles(e)) return
            e.preventDefault()
            depth.current += 1
            if (!disabled) setDragging(true)
        },
        onDragOver: (e) => {
            if (!hasFiles(e)) return
            e.preventDefault()
            e.dataTransfer.dropEffect = disabled ? 'none' : 'copy'
        },
        onDragLeave: (e) => {
            if (!hasFiles(e)) return
            depth.current = Math.max(0, depth.current - 1)
            if (depth.current === 0) setDragging(false)
        },
        onDrop: (e) => {
            if (!hasFiles(e)) return
            e.preventDefault()
            depth.current = 0
            setDragging(false)
            if (disabled) return
            const files = Array.from(e.dataTransfer.files ?? [])
            if (files.length) onFiles(multiple ? files : files.slice(0, 1))
        },
    }

    const buttonProps = clickable
        ? {
            role: 'button',
            tabIndex: disabled ? -1 : 0,
            'aria-label': label,
            'aria-disabled': disabled || undefined,
            onClick: open,
            onKeyDown: (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    open()
                }
            },
        }
        : {}

    const classes = ['ui-drop', className, dragging && 'is-dragging', disabled && 'is-disabled'].filter(Boolean).join(' ')

    return (
        <>
            <div className={classes} {...handlers} {...buttonProps}>
                {typeof children === 'function' ? children({ dragging, open }) : children}
            </div>
            {/* 영역 밖에 두어 input 의 클릭이 영역의 onClick 으로 다시 올라가지 않게 함 */}
            <input
                ref={inputRef}
                type="file"
                accept={accept}
                multiple={multiple}
                hidden
                tabIndex={-1}
                onChange={(e) => {
                    const files = Array.from(e.target.files ?? [])
                    e.target.value = ''        // 같은 파일을 다시 골라도 onChange 가 오도록
                    if (files.length) onFiles(files)
                }}
            />
        </>
    )
}
