/**
 * 프로젝트 분류 (여러 개 선택 가능)
 * DB 의 projects.categories 는 MySQL SET 타입이라 'web,ai' 처럼 쉼표로 이어진 문자열로 저장·조회됩니다.
 * API 에서는 항상 아래 순서로 정렬된 배열(['web', 'ai'])로 주고받습니다.
 */
export const CATEGORIES = ['web', 'game', 'ai', 'database', 'etc']

/** 'ai,web' → ['web', 'ai'] */
export function toCategories(value) {
    const picked = new Set(String(value ?? '').split(',').filter(Boolean))
    return CATEGORIES.filter((c) => picked.has(c))
}

/** 조회 결과 행의 categories 문자열을 배열로 바꿉니다. */
export const withCategories = (row) => ({ ...row, categories: toCategories(row.categories) })
