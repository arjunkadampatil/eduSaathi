import { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, Inbox, Loader2, X } from 'lucide-react';

export function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden="true" />;
}

export function PageLoader() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-[40vh] items-center justify-center gap-3 text-slate-500" role="status">
      <Spinner />
      <span>{t('common.loading')}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mt-4 font-display font-semibold text-slate-900 dark:text-white">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  const { t } = useTranslation();
  return (
    <div className="card flex flex-col items-center gap-3 p-8 text-center" role="alert">
      <p className="font-display font-semibold text-slate-900 dark:text-white">{t('common.errorTitle')}</p>
      <p className="text-sm text-slate-500 dark:text-slate-400">{error?.message}</p>
      {onRetry && (
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          {t('common.retry')}
        </button>
      )}
    </div>
  );
}

const STATUS_STYLE = { approved: 'badge-green', pending: 'badge-amber', rejected: 'badge-red' };
export function StatusBadge({ status }) {
  const { t } = useTranslation();
  return <span className={`badge ${STATUS_STYLE[status] ?? 'badge-slate'}`}>{t(`common.status.${status}`)}</span>;
}

const ROLE_STYLE = { student: 'badge-slate', guider: 'badge-indigo', tutor: 'badge-cyan', admin: 'badge-amber' };
export function RoleBadge({ role }) {
  const { t } = useTranslation();
  return <span className={`badge ${ROLE_STYLE[role] ?? 'badge-slate'}`}>{t(`common.roles.${role}`)}</span>;
}

export function Field({ label, error, hint, children, className = '' }) {
  const id = useId();
  const child = typeof children === 'function' ? children({ id, invalid: Boolean(error) }) : children;
  return (
    <div className={className}>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {child}
      {hint && !error && <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon }) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
        {Icon && (
          <span className="flex h-9 w-9 items-center justify-center rounded-card bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-primary-300">
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">{value}</p>
    </div>
  );
}

export function Modal({ open, onClose, title, children, size = 'max-w-md' }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`m-auto w-[calc(100%-2rem)] ${size} rounded-card bg-white p-0 text-slate-700 shadow-lift backdrop:bg-slate-900/60 backdrop:backdrop-blur-sm dark:bg-slate-900 dark:text-slate-300`}
      aria-labelledby="modal-title"
    >
      {open && (
        <div>
          <div className="card-header">
            <h2 id="modal-title" className="card-title">
              {title}
            </h2>
            <button type="button" className="btn btn-ghost -mr-2 p-2" onClick={onClose} aria-label={t('common.close')}>
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="p-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function BackLink({ to, children }) {
  return (
    <Link to={to} className="link mb-4 inline-flex items-center gap-1 text-sm">
      <ChevronLeft className="h-4 w-4" aria-hidden="true" /> {children}
    </Link>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-slate-600 dark:text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

// Initials on a colour picked from the name, so every person gets a stable avatar without an
// external image service.
const AVATAR_COLORS = ['bg-primary-600', 'bg-accent-700', 'bg-emerald-700', 'bg-rose-700', 'bg-amber-700', 'bg-violet-700'];
export function Avatar({ name = '', photo, size = 'h-10 w-10 text-sm' }) {
  const initials = name
    .replace(/^Dr\.?\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  const color = AVATAR_COLORS[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  if (photo) return <img src={photo} alt="" className={`${size} shrink-0 rounded-full object-cover`} loading="lazy" />;
  return (
    <span className={`${size} ${color} flex shrink-0 items-center justify-center rounded-full font-semibold text-white`} aria-hidden="true">
      {initials || '?'}
    </span>
  );
}

export function CardSkeletons({ count = 6, className = 'h-44' }) {
  return Array.from({ length: count }, (_, i) => <div key={i} className={`skeleton ${className}`} />);
}

export function Alert({ kind = 'error', children }) {
  const styles = {
    error: 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
    info: 'border-primary-200 bg-primary-50 text-primary-800 dark:border-primary-500/30 dark:bg-primary-500/10 dark:text-primary-200',
    warning: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200',
  };
  return (
    <div className={`rounded-card border px-4 py-3 text-sm ${styles[kind]}`} role={kind === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}
