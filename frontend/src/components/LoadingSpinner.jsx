/**
 * LoadingSpinner — Reusable full-page loading spinner.
 * Replaces the repeated `<div className="spinner-container"><div className="spinner"></div></div>` pattern.
 */
export default function LoadingSpinner() {
  return (
    <div className="spinner-container">
      <div className="spinner"></div>
    </div>
  );
}
