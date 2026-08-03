/**
 * TutorCard — Reusable tutor listing card.
 * Extracted from the inline JSX inside Tutors.jsx map() loop,
 * following the same pattern as the existing GuiderCard component.
 *
 * Props:
 *   tutor - tutor object from API
 *   index - index in list (used for staggered animation delay)
 *   t     - i18next translate function
 */
import { useNavigate } from 'react-router-dom';

export default function TutorCard({ tutor, index = 0, t }) {
  const navigate = useNavigate();

  return (
    <div
      className="tutor-card card fade-in-up"
      style={{ animationDelay: `${index * 0.07}s`, cursor: 'pointer' }}
      onClick={() => navigate(`/tutors/${tutor.id}`)}
    >
      <div className="tutor-avatar-area">
        <div className="tutor-avatar">
          {tutor.name.charAt(0).toUpperCase()}
        </div>
      </div>
      <div className="tutor-info">
        <h3 className="tutor-name">{tutor.name}</h3>
        <div className="tutor-subject">
          <span>📖</span> {tutor.subject || tutor.field || (t ? t('tutors.card.no_subject') : 'No subject listed')}
        </div>
        {(tutor.location || tutor.city) && (
          <div className="tutor-location">
            <span>📍</span> {tutor.location || tutor.city}
          </div>
        )}
        {tutor.experience && (
          <div className="tutor-exp">
            <span>⏱️</span> {t ? t('tutors.card.experience', { exp: tutor.experience }) : `${tutor.experience} exp`}
          </div>
        )}
      </div>
      {(tutor.contact || tutor.phone || tutor.whatsapp) && (
        <div className="tutor-footer" style={{ marginTop: 'auto' }}>
          <a
            href={`tel:${tutor.contact || tutor.phone || tutor.whatsapp}`}
            className="btn btn-primary btn-sm"
            onClick={(e) => e.stopPropagation()}
          >
            {t ? t('tutors.card.contact') : 'Call'}
          </a>
          <a
            href={`https://wa.me/${(tutor.whatsapp || tutor.contact || tutor.phone || '').replace(/\D/g, '')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm whatsapp-green"
            onClick={(e) => e.stopPropagation()}
          >
            {t ? t('tutors.card.whatsapp') : 'WhatsApp'}
          </a>
        </div>
      )}
    </div>
  );
}
