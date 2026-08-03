/**
 * ProfilePageLayout — Shared layout for GuiderProfile and TutorProfile.
 * Both pages were 90% identical; this component holds all the shared structure.
 *
 * Props:
 *   person       - the guider or tutor data object
 *   backTo       - path for back link (e.g. '/guiders')
 *   backLabel    - text for back link (e.g. '← Back to Guiders')
 *   pageTitle    - hero h1 text
 *   categoryPill - optional extra pill content (guiders have category + field pill)
 *   extraInfo    - optional extra info rows below designation/city (e.g. mentor_type)
 *   tipTitle     - highlight section heading
 *   tipBody      - highlight section paragraph JSX/text
 *   tipNote      - key insight note text
 */
import { Link } from 'react-router-dom';
import ChatBox from './ChatBox';
import ContactButtons from './ContactButtons';
import AcademicStats from './AcademicStats';
import PageHero from './PageHero';

export default function ProfilePageLayout({
  person,
  backTo,
  backLabel,
  pageTitle,
  categoryPill,
  extraInfo,
  tipTitle,
  tipBody,
  tipNote,
}) {
  const avatarUrl = (name) =>
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1a73e8&color=fff&size=300`;

  return (
    <div className="profile-page">
      <PageHero title={pageTitle} backLink={backTo} backLabel={backLabel} />

      <div className="container profile-container">
        <div className="profile-grid">

          {/* ── Left Panel ── */}
          <div className="profile-info-card">
            <div className="glass-card">
              <div className="avatar-container">
                <img
                  src={person.photo || avatarUrl(person.name)}
                  alt={person.name}
                  className="main-avatar"
                  onError={(e) => { e.target.src = avatarUrl(person.name); }}
                />
              </div>

              <h2 className="display-name">{person.name}</h2>

              {/* Category / field pills */}
              {categoryPill}

              {person.designation && (
                <p className="profile-designation">🏛️ {person.designation}</p>
              )}
              {person.city && (
                <p className="profile-city">📍 {person.city}</p>
              )}

              {/* Any extra info rows (e.g. mentor_type for guiders) */}
              {extraInfo}

              <ContactButtons
                whatsapp={person.whatsapp}
                email={person.email}
                phone={person.phone}
                linkedin={person.linkedin}
              />
            </div>
          </div>

          {/* ── Right Panel ── */}
          <div className="profile-content">

            {/* Academic Details */}
            <AcademicStats
              tenth_marks={person.tenth_marks}
              tenth_board={person.tenth_board}
              twelfth_marks={person.twelfth_marks}
              twelfth_board={person.twelfth_board}
            />

            {/* Achievements */}
            {person.achievements && (
              <div className="glass-card">
                <h3 className="section-title">🏆 Achievements</h3>
                <div className="pills-container">
                  {person.achievements.split(',').map((ach, i) => (
                    <span key={i} className="achievement-pill">{ach.trim()}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Tips / Highlight */}
            <div className="glass-card highlight-section">
              <h3 className="section-title">{tipTitle}</h3>
              <p>{tipBody}</p>
              {tipNote && (
                <div className="inspiration-note">
                  <span>🔑</span>
                  <span>{tipNote}</span>
                </div>
              )}
            </div>

            {/* Live Chat */}
            <div className="glass-card chat-section">
              {person.user_id ? (
                <ChatBox peerId={person.user_id} peerName={person.name} />
              ) : (
                <div className="chat-placeholder">
                  <p>💬 Chat is unavailable because this person hasn't registered a user account yet.</p>
                </div>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
