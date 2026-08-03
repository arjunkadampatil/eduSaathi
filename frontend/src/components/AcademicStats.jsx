/**
 * AcademicStats — Reusable academic marks display.
 * Shows 10th and 12th marks stat cards. Used in both GuiderProfile and TutorProfile.
 *
 * Props:
 *   tenth_marks   - string or number
 *   tenth_board   - board name string (optional)
 *   twelfth_marks - string or number
 *   twelfth_board - board name string (optional)
 *   title         - section heading (optional)
 *   tenthLabel    - label for 10th marks (optional)
 *   twelfthLabel  - label for 12th marks (optional)
 */
export default function AcademicStats({
  tenth_marks,
  tenth_board,
  twelfth_marks,
  twelfth_board,
  title = '📚 Academic Details',
  tenthLabel,
  twelfthLabel,
}) {
  if (!tenth_marks && !twelfth_marks) return null;

  return (
    <div className="glass-card">
      <h3 className="section-title">{title}</h3>
      <div className="stats-row">
        {tenth_marks && (
          <div className="stat-card">
            <span className="stat-label">
              {tenthLabel || `10th Marks${tenth_board ? ` (${tenth_board})` : ''}`}
            </span>
            <span className="stat-value">{tenth_marks}</span>
          </div>
        )}
        {twelfth_marks && (
          <div className="stat-card">
            <span className="stat-label">
              {twelfthLabel || `12th Marks${twelfth_board ? ` (${twelfth_board})` : ''}`}
            </span>
            <span className="stat-value">{twelfth_marks}</span>
          </div>
        )}
      </div>
    </div>
  );
}
