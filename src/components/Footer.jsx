import { Link } from 'react-router-dom'
import { FaEnvelope, FaMapMarkerAlt } from 'react-icons/fa'
import professor from '../data/professor.json'
import { LAB_INFO, NAV } from '../constants/navigation'

export default function Footer() {
    return (
        <footer className="footer">
            <div className="footer_inner">
                <div className="footer_brand">
                    <Link to="/" className="footer_logo">
                        <img src="/DBLABlogo.png" alt="" />
                        <span>
                            <strong>DATABASE LAB</strong>
                            <small>{LAB_INFO.university} {LAB_INFO.name}</small>
                        </span>
                    </Link>
                    <address className="footer_contact">
                        <p><FaMapMarkerAlt aria-hidden="true" /> {LAB_INFO.address}</p>
                        {professor.email && (
                            <p>
                                <FaEnvelope aria-hidden="true" /> 지도교수 {professor.name}{' '}
                                <a href={`mailto:${professor.email}`}>{professor.email}</a>
                            </p>
                        )}
                    </address>
                </div>

                <nav className="footer_sitemap" aria-label="사이트맵">
                    {NAV.map((group) => (
                        <div key={group.label}>
                            <h4><Link to={group.to}>{group.label}</Link></h4>
                            <ul>
                                {group.children.map((c) => (
                                    <li key={c.to}><Link to={c.to}>{c.label}</Link></li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </nav>
            </div>
            <div className="footer_bottom">
                <small>© {new Date().getFullYear()} Database Lab, {LAB_INFO.university}. All rights reserved.</small>
            </div>
        </footer>
    )
}
