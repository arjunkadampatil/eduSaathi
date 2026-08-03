/**
 * EmptyState — Reusable empty/no-results display.
 * Replaces the repeated empty-state pattern across Guiders, Tutors, Resources, Notifications, Home.
 *
 * Props:
 *   icon     - emoji string, default '📂'
 *   title    - heading text (required)
 *   subtitle - body text (optional)
 *   style    - optional extra inline styles on the wrapper
 */
export default function EmptyState({ icon = '📂', title, subtitle, style }) {
  return (
    <div className="empty-state" style={style}>
      <span className="empty-state-icon">{icon}</span>
      {title && <h3>{title}</h3>}
      {subtitle && <p>{subtitle}</p>}
    </div>
  );
}
