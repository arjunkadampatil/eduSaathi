/**
 * ContactButtons — Reusable contact action buttons.
 * Used in both GuiderProfile and TutorProfile (previously copy-pasted).
 *
 * Props:
 *   whatsapp  - phone number string
 *   email     - email address string
 *   phone     - phone number string
 *   linkedin  - LinkedIn URL string
 *   labels    - optional { whatsapp, email, phone, linkedin } label overrides
 */
export default function ContactButtons({ whatsapp, email, phone, linkedin, labels = {} }) {
  return (
    <div className="contact-buttons">
      {whatsapp && (
        <a
          href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`}
          target="_blank"
          rel="noopener noreferrer"
          className="contact-btn whatsapp-btn"
        >
          {labels.whatsapp || '💬 WhatsApp'}
        </a>
      )}
      {email && (
        <a href={`mailto:${email}`} className="contact-btn email-btn">
          {labels.email || '✉️ Email'}
        </a>
      )}
      {phone && (
        <a href={`tel:${phone}`} className="contact-btn phone-btn">
          {labels.phone || '📞 Call'}
        </a>
      )}
      {linkedin && (
        <a
          href={linkedin.startsWith('http') ? linkedin : `https://${linkedin}`}
          target="_blank"
          rel="noopener noreferrer"
          className="contact-btn linkedin-btn"
        >
          {labels.linkedin || '🔗 LinkedIn'}
        </a>
      )}
    </div>
  );
}
