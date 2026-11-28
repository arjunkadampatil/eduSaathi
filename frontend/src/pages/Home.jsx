import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, Megaphone, MessageCircle, Search, Sparkles, UserPlus } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import MentorCard from '../components/MentorCard';
import { CardSkeletons, EmptyState, ErrorState } from '../components/ui';

function Stat({ value, label }) {
  return (
    <div>
      <dt className="text-sm text-primary-100">{label}</dt>
      <dd className="font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">{value ?? '–'}</dd>
    </div>
  );
}

export default function Home() {
  const { t, i18n } = useTranslation();
  const guiders = useQuery({ queryKey: ['guiders', {}], queryFn: () => api.get('/api/guiders') });
  const tutors = useQuery({ queryKey: ['tutors', {}], queryFn: () => api.get('/api/tutors') });
  const categories = useQuery({ queryKey: ['guider-categories'], queryFn: () => api.get('/api/guiders/categories') });
  const books = useQuery({ queryKey: ['resource-categories'], queryFn: () => api.get('/api/resources/categories') });
  const announcements = useQuery({ queryKey: ['announcements'], queryFn: () => api.get('/api/notifications') });

  const bookCount = books.data?.reduce((sum, c) => sum + c.count, 0);
  const steps = [
    { icon: Search, title: t('home.how.s1'), text: t('home.how.s1d') },
    { icon: MessageCircle, title: t('home.how.s2'), text: t('home.how.s2d') },
    { icon: BookOpen, title: t('home.how.s3'), text: t('home.how.s3d') },
  ];

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-primary-700 via-primary-600 to-accent-700">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-medium text-white ring-1 ring-white/25">
              <Sparkles className="h-4 w-4" aria-hidden="true" /> {t('home.badge')}
            </span>
            <h1 className="mt-5 text-3xl leading-tight font-extrabold tracking-tight text-white sm:text-5xl">{t('home.title')}</h1>
            <p className="mt-5 max-w-xl text-lg text-primary-50">{t('home.subtitle')}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/guiders" className="btn bg-white text-primary-700 shadow-lift hover:bg-primary-50">
                <Search className="h-4 w-4" aria-hidden="true" /> {t('home.findMentor')}
              </Link>
              <Link to="/resources" className="btn bg-white/10 text-white ring-1 ring-white/40 hover:bg-white/20">
                <BookOpen className="h-4 w-4" aria-hidden="true" /> {t('home.browseBooks')}
              </Link>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-6 rounded-card bg-white/10 p-6 ring-1 ring-white/20 backdrop-blur">
            <Stat label={t('home.stats.guiders')} value={guiders.data?.length} />
            <Stat label={t('home.stats.tutors')} value={tutors.data?.length} />
            <Stat label={t('home.stats.books')} value={bookCount} />
            <Stat label={t('home.stats.languages')} value={2} />
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6" aria-labelledby="how-title">
        <h2 id="how-title" className="text-2xl font-bold">
          {t('home.how.title')}
        </h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="card flex gap-4 p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-primary-300">
                <s.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display font-semibold text-slate-900 dark:text-white">
                  {i + 1}. {s.title}
                </p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>

        {categories.data?.length > 0 && (
          <div className="mt-10">
            <h2 className="text-lg font-semibold">{t('home.categories')}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {categories.data.map((c) => (
                <Link key={c.name} to={`/guiders?category=${encodeURIComponent(c.name)}`} className="chip">
                  {c.name} <span className="text-slate-400">{c.count}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="bg-white py-14 dark:bg-slate-900/50" aria-labelledby="featured-title">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="featured-title" className="text-2xl font-bold">
                {t('home.featured')}
              </h2>
              <p className="mt-1 text-slate-600 dark:text-slate-400">{t('home.featuredSub')}</p>
            </div>
            <Link to="/guiders" className="link inline-flex items-center gap-1 text-sm">
              {t('home.viewAll')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {guiders.isPending && <CardSkeletons count={6} className="h-[196px]" />}
            {guiders.isError && (
              <div className="sm:col-span-2 lg:col-span-3">
                <ErrorState error={guiders.error} onRetry={guiders.refetch} />
              </div>
            )}
            {guiders.data?.slice(0, 6).map((g) => <MentorCard key={g.id} person={g} />)}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1.3fr_1fr]">
        <div aria-labelledby="updates-title">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="updates-title" className="text-2xl font-bold">
                {t('home.updates')}
              </h2>
              <p className="mt-1 text-slate-600 dark:text-slate-400">{t('home.updatesSub')}</p>
            </div>
            <Link to="/notifications" className="link inline-flex items-center gap-1 text-sm">
              {t('home.viewAll')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="card mt-5 divide-y divide-slate-100 dark:divide-slate-800">
            {announcements.isPending && <div className="skeleton m-4 h-24" />}
            {announcements.isError && <ErrorState error={announcements.error} onRetry={announcements.refetch} />}
            {announcements.data?.length === 0 && <EmptyState icon={Megaphone} title={t('updates.empty')} />}
            {announcements.data?.slice(0, 3).map((a) => (
              <article key={a.id} className="p-5">
                <p className="text-xs text-slate-500 dark:text-slate-400">{formatDate(a.created_at, i18n.language)}</p>
                <h3 className="mt-1 font-semibold">{a.title}</h3>
                {a.description && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{a.description}</p>}
              </article>
            ))}
          </div>
        </div>
        <aside className="card flex flex-col justify-center bg-gradient-to-br from-accent-50 to-primary-50 p-8 dark:from-slate-900 dark:to-slate-900">
          <UserPlus className="h-8 w-8 text-accent-700 dark:text-accent-400" aria-hidden="true" />
          <h2 className="mt-4 text-2xl font-bold">{t('home.ctaTitle')}</h2>
          <p className="mt-2 text-slate-600 dark:text-slate-400">{t('home.ctaText')}</p>
          <Link to="/register?as=guider" className="btn btn-primary mt-6 self-start">
            {t('home.ctaButton')}
          </Link>
        </aside>
      </section>
    </>
  );
}
