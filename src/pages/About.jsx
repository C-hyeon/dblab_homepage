import { useState } from 'react'
import useTitle from '../hooks/useTitle'
import { LAB_INFO } from '../constants/navigation'
import { RECRUIT } from '../constants/recruit'
import RecruitModal from '../components/RecruitModal'
import '../styles/about.scss'

export default function About() {
    useTitle('ETC | DATABASE LAB')
    const [recruitOpen, setRecruitOpen] = useState(false)

    return (
        <section className="container">
            <h1 id="location">위치</h1>
            <p>{LAB_INFO.address} {LAB_INFO.room}</p>
            <div className="googlemap">
                <iframe
                    title="데이터베이스 연구실 위치 지도"
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d220.94291578517195!2d127.15672833846321!3d37.87423079601757!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x357cd100091617eb%3A0x950e64c288e2c9ed!2z642w7J207YSw67Kg7J207IqkIOuwjyDsnZHsmqnsi5zsiqTthZwg7Iuk7Iq17Iuk!5e0!3m2!1sko!2skr!4v1760938655635!5m2!1sko!2skr"
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                ></iframe>
            </div>
            <div className="recruit" id="recruit">
                <h1>랩원 모집</h1>
                <button
                    type="button"
                    className="recruit_poster"
                    onClick={() => setRecruitOpen(true)}
                    aria-haspopup="dialog"
                    aria-label={`${RECRUIT.title} 안내 보기`}
                >
                    <img className="recruit_image" src="/images/DBLAB_recruitment.png" alt="데이터베이스 연구실 랩원 모집 포스터" />
                </button>
                <p className="recruit_hint">포스터를 누르면 모집 안내를 볼 수 있습니다.</p>
            </div>

            <RecruitModal open={recruitOpen} onClose={() => setRecruitOpen(false)} />
        </section>
    )
}
