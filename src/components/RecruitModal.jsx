import { FaCheckCircle, FaExternalLinkAlt } from 'react-icons/fa'
import Modal from './Modal'
import { RECRUIT } from '../constants/recruit'

function CheckList({ children }) {
    return <ul className="recruit-modal_list">{children}</ul>
}

function CheckItem({ children }) {
    return (
        <li>
            <FaCheckCircle className="recruit-modal_check" aria-hidden="true" />
            <span>{children}</span>
        </li>
    )
}

/** 랩원 모집 안내 모달 (하단 '지원하기' → 카카오톡 오픈채팅) */
export default function RecruitModal({ open, onClose }) {
    return (
        <Modal open={open} onClose={onClose} title={RECRUIT.title}>
            <div className="recruit-modal">
                <p className="recruit-modal_eyebrow">DATABASE LABORATORY</p>
                <div className="recruit-modal_intro">
                    {RECRUIT.intro.map((line) => <p key={line}>{line}</p>)}
                </div>

                {RECRUIT.sections.map((s) => (
                    <section key={s.title} className="recruit-modal_section">
                        <h3>{s.title}</h3>
                        <CheckList>
                            {s.items.map((item) => <CheckItem key={item}>{item}</CheckItem>)}
                        </CheckList>
                    </section>
                ))}

                <section className="recruit-modal_section">
                    <h3>기타문의</h3>
                    <CheckList>
                        <CheckItem>
                            랩장 전화번호 : <a href={`tel:${RECRUIT.phone.replaceAll('-', '')}`}>{RECRUIT.phone}</a>
                        </CheckItem>
                        <CheckItem>
                            카카오톡 오픈채팅방 :{' '}
                            <a href={RECRUIT.kakaoUrl} target="_blank" rel="noopener noreferrer">{RECRUIT.kakaoUrl}</a>
                        </CheckItem>
                        <CheckItem>지원서 양식 문의는 오픈채팅을 통해 연락 주시면 빠르게 안내해 드리겠습니다!</CheckItem>
                    </CheckList>
                </section>

                <div className="recruit-modal_footer">
                    <a
                        className="ui-btn recruit-modal_apply"
                        href={RECRUIT.kakaoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        지원하기 <FaExternalLinkAlt aria-hidden="true" />
                    </a>
                </div>
            </div>
        </Modal>
    )
}
