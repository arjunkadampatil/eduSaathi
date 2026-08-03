/**
 * PageHero — Reusable page banner/hero section.
 * Replaces the identical `<div className="page-hero">` block repeated in 6 pages.
 *
 * Props:
 *   title      - main heading (required)
 *   subtitle   - body text below heading (optional)
 *   backLink   - React Router `<Link to>` path (optional)
 *   backLabel  - text for the back link (optional, default '← Back')
 */
import { Link } from 'react-router-dom';

export default function PageHero({ title, subtitle, backLink, backLabel = '← Back' }) {
  return (
    <div className="page-hero">
      <div className="container page-hero-content">
        {backLink && (
          <Link to={backLink} className="back-link">{backLabel}</Link>
        )}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </div>
  );
}
