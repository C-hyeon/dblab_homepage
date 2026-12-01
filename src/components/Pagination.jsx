/** 게시판 공용 페이지 번호 (최대 5개 노출) */
export default function Pagination({ page, totalPages, onChange }) {
    if (totalPages <= 1) return null
    const start = Math.max(1, Math.min(page - 2, totalPages - 4))
    const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i)

    return (
        <nav className="ui-pagination" aria-label="페이지">
            <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>이전</button>
            {pages.map((n) => (
                <button
                    type="button"
                    key={n}
                    className={n === page ? 'is-active' : ''}
                    aria-current={n === page ? 'page' : undefined}
                    onClick={() => onChange(n)}
                >
                    {n}
                </button>
            ))}
            <button type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>다음</button>
        </nav>
    )
}
