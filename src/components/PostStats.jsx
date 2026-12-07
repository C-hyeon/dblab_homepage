import { FaEye, FaRegComment, FaRegHeart } from 'react-icons/fa'

/** 목록용 조회수·좋아요 수·댓글 수 (값이 없는 항목은 생략) */
export default function PostStats({ viewCount, likeCount, commentCount, className = '' }) {
    const items = [
        { key: 'view', value: viewCount, Icon: FaEye, label: '조회' },
        { key: 'like', value: likeCount, Icon: FaRegHeart, label: '좋아요' },
        { key: 'comment', value: commentCount, Icon: FaRegComment, label: '댓글' },
    ].filter((s) => s.value !== undefined && s.value !== null)

    return (
        <span className={`ui-stats ${className}`.trim()}>
            {items.map((s) => (
                <span key={s.key} className={`ui-stats_item ui-stats_item--${s.key}`} title={`${s.label} ${s.value}`}>
                    <s.Icon aria-hidden="true" />
                    <span className="ui-visually-hidden">{s.label} </span>
                    {s.value}
                </span>
            ))}
        </span>
    )
}
