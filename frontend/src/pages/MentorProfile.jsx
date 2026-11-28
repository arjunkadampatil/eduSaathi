import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Award, BookOpen, Briefcase, ExternalLink, Lock, Mail, MapPin, MessageCircle, Phone, UserX } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Avatar, BackLink, EmptyState, ErrorState } from '../components/ui';

function Section({ title, children }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

// wa.me needs the country code; Indian numbers are often saved without it.
function waLink(number) {
  const digits = number.replace(/\D/g, '');
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
}

export default function MentorProfile({ kind }) {
  const { t } = useTranslation();
  const { id } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const query = useQuery({
    queryKey: [kind, id, Boolean(user)],
    queryFn: () => api.get(`/api/${kind}/${id}`),
    retry: (count, err) => err.status !== 404 && count < 1,
  });

  const back = kind === 'guiders' ? t('mentor.backGuiders') : t('mentor.backTutors');
  if (query.isPending) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6" role="status" aria-label={t('common.loading')}>
        <div className="skeleton mb-4 h-5 w-32" />
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <div className="skeleton h-[420px]" />
          <div className="space-y-6">
            <div className="skeleton h-28" />
            <div className="skeleton h-40" />
            <div className="skeleton h-28" />
          </div>
        </div>
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <BackLink to={`/${kind}`}>{back}</BackLink>
        {query.error.status === 404 ? (
          <div className="card">
            <EmptyState icon={UserX} title={t('mentor.notFound')} />
          </div>
        ) : (
          <ErrorState error={query.error} onRetry={query.refetch} />
        )}
      </div>
    );
  }

  const p = query.data;
  const achievements = (p.achievements ?? '').split(',').map((a) => a.trim()).filter(Boolean);
  const isSelf = user?.id === p.id;
  const contacts = [
    p.whatsapp && { href: waLink(p.whatsapp), label: t('mentor.whatsapp'), icon: MessageCircle, external: true },
    p.phone && { href: `tel:${p.phone.replace(/\s/g, '')}`, label: t('mentor.call'), icon: Phone },
    p.email && { href: `mailto:${p.email}`, label: t('mentor.email'), icon: Mail },
    p.linkedin && { href: p.linkedin, label: t('mentor.linkedin'), icon: ExternalLink, external: true },
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <BackLink to={`/${kind}`}>{back}</BackLink>
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <aside className="card h-fit p-6 text-center lg:sticky lg:top-24">
          <div className="flex justify-center">
            <Avatar name={p.name} photo={p.photo} size="h-28 w-28 text-3xl" />
          </div>
          <h1 className="mt-4 text-2xl font-bold">{p.name}</h1>
          {p.designation && <p className="mt-1 text-slate-600 dark:text-slate-400">{p.designation}</p>}
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {p.category && <span className="badge badge-indigo">{p.category}</span>}
            {p.role === 'guider' && <span className="badge badge-cyan">{t(`mentor.types.${p.mentor_type ?? 'mentor_only'}`)}</span>}
          </div>
          <dl className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-400">
            {p.field && (
              <div className="flex items-center justify-center gap-2">
                <dt className="sr-only">{t('fields.field')}</dt>
                <dd className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-slate-400" aria-hidden="true" /> {p.field}
                </dd>
              </div>
            )}
            {p.city && (
              <div className="flex items-center justify-center gap-2">
                <dt className="sr-only">{t('fields.city')}</dt>
                <dd className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" /> {p.city}
                </dd>
              </div>
            )}
          </dl>

          {!isSelf && (
            <div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-left dark:border-slate-800">
              {user ? (
                <Link to={`/messages/${p.id}`} className="btn btn-primary w-full">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" /> {t('mentor.message', { name: p.name.split(' ')[0] })}
                </Link>
              ) : (
                <Link to="/login" state={{ from: location.pathname }} className="btn btn-primary w-full">
                  <Lock className="h-4 w-4" aria-hidden="true" /> {t('mentor.signInToMessage')}
                </Link>
              )}
              {p.contactHidden ? (
                <p className="text-center text-xs text-slate-500 dark:text-slate-400">{t('mentor.contactHidden')}</p>
              ) : (
                contacts.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {contacts.map((c) => (
                      <a
                        key={c.label}
                        href={c.href}
                        className="btn btn-secondary btn-sm"
                        {...(c.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                      >
                        <c.icon className="h-4 w-4" aria-hidden="true" /> {c.label}
                      </a>
                    ))}
                  </div>
                )
              )}
            </div>
          )}
        </aside>

        <div className="space-y-6">
          {p.bio && (
            <Section title={t('mentor.about')}>
              <p className="text-slate-700 dark:text-slate-300">{p.bio}</p>
            </Section>
          )}
          {(p.subject || p.experience) && (
            <Section title={t('mentor.subjects')}>
              <p className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <BookOpen className="h-4 w-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
                {p.subject}
                {p.experience && <span className="text-slate-500 dark:text-slate-400">· {t('mentor.experience')}: {p.experience}</span>}
              </p>
            </Section>
          )}
          {(p.tenth_marks || p.twelfth_marks) && (
            <Section title={t('mentor.academics')}>
              <dl className="grid gap-3 sm:grid-cols-2">
                {[
                  [t('mentor.tenth'), p.tenth_marks, p.tenth_board],
                  [t('mentor.twelfth'), p.twelfth_marks, p.twelfth_board],
                ]
                  .filter(([, marks]) => marks)
                  .map(([label, marks, board]) => (
                    <div key={label} className="rounded-card bg-slate-50 p-4 dark:bg-slate-800/60">
                      <dt className="text-sm text-slate-500 dark:text-slate-400">{label}</dt>
                      <dd className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
                        {marks} {board && <span className="text-sm font-medium text-slate-500 dark:text-slate-400">{board}</span>}
                      </dd>
                    </div>
                  ))}
              </dl>
            </Section>
          )}
          {achievements.length > 0 && (
            <Section title={t('mentor.achievements')}>
              <ul className="flex flex-wrap gap-2">
                {achievements.map((a) => (
                  <li key={a} className="badge badge-amber px-3 py-1 text-sm">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" /> {a}
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
