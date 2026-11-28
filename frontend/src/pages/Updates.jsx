import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Info, Megaphone, Newspaper, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate, timeAgo } from '../lib/format';
import { EmptyState, ErrorState, PageHeader } from '../components/ui';

function Announcements() {
  const { t, i18n } = useTranslation();
  const query = useQuery({ queryKey: ['announcements'], queryFn: () => api.get('/api/notifications') });
  if (query.isPending) return <div className="skeleton h-64" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  if (!query.data.length) return <div className="card"><EmptyState icon={Megaphone} title={t('updates.empty')} /></div>;
  return (
    <ul className="space-y-4">
      {query.data.map((a) => (
        <li key={a.id} className="card p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {formatDate(a.created_at, i18n.language)}
            {a.author && ` · ${t('updates.postedBy', { name: a.author })}`}
          </p>
          <h2 className="mt-1 text-lg font-semibold">{a.title}</h2>
          {a.description && <p className="mt-1 text-slate-600 dark:text-slate-400">{a.description}</p>}
          {a.link && (
            <a href={a.link} target="_blank" rel="noreferrer" className="link mt-3 inline-flex items-center gap-1 text-sm">
              {a.link.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]} <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

function NewsFeed({ category }) {
  const { t, i18n } = useTranslation();
  const query = useQuery({
    queryKey: ['news', category],
    queryFn: () => api.get(`/api/notifications/ai?category=${category}`),
    // A stale category refreshes in the background; poll briefly until the new items land.
    refetchInterval: (q) => (q.state.data?.refreshing && q.state.dataUpdateCount < 12 ? 5000 : false),
  });
  if (query.isPending) return <div className="skeleton h-64" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;

  const { items, fetchedAt, sources, searchEntryPoint, refreshing, enabled } = query.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
        {fetchedAt && <span>{t('updates.found', { when: timeAgo(fetchedAt, i18n.language) })}</span>}
        {refreshing && (
          <span className="inline-flex items-center gap-1.5" role="status">
            <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> {t('updates.refreshing')}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="card">
          <EmptyState icon={Newspaper} title={t('updates.empty')} text={enabled ? t('updates.emptyNews') : t('updates.disabled')} />
        </div>
      ) : (
        <ul className="space-y-4">
          {items.map((n) => (
            <li key={n.id} className="card p-5">
              {n.published_date && <p className="text-xs text-slate-500 dark:text-slate-400">{n.published_date}</p>}
              <h2 className="mt-1 text-lg font-semibold">{n.title}</h2>
              {n.summary && <p className="mt-1 text-slate-600 dark:text-slate-400">{n.summary}</p>}
              <a href={n.source_url} target="_blank" rel="noreferrer" className="link mt-3 inline-flex items-center gap-1 text-sm">
                {t('updates.source')}: {n.source_title} <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <div className="card space-y-3 p-5 text-sm">
          <p className="flex gap-2 text-slate-600 dark:text-slate-400">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {t('updates.aiNote')}
          </p>
          {sources?.length > 0 && (
            <div>
              <p className="font-medium text-slate-900 dark:text-white">{t('updates.sources')}</p>
              <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                {sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer" className="link">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {searchEntryPoint && (
            // Google's grounding terms require showing this Search Suggestions chip. It is
            // Google-supplied HTML, so it renders in a sandboxed frame.
            <iframe title="Google Search suggestions" srcDoc={searchEntryPoint} sandbox="allow-popups allow-popups-to-escape-sandbox" className="h-16 w-full rounded-card border-0 bg-transparent" />
          )}
        </div>
      )}
    </div>
  );
}

export default function Updates() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'announcements';
  const categories = useQuery({ queryKey: ['news-categories'], queryFn: () => api.get('/api/notifications/ai/categories') });
  const tabs = [{ key: 'announcements', label: t('updates.announcements') }, ...(categories.data ?? []).map((c) => ({ key: c.key, label: t(`updates.categories.${c.key}`, { defaultValue: c.label }) }))];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <PageHeader title={t('updates.title')} subtitle={t('updates.subtitle')} />
      <div className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-2" role="group" aria-label={t('updates.title')}>
          {tabs.map((tb) => (
            <button
              key={tb.key}
              type="button"
              className="chip"
              aria-pressed={tab === tb.key}
              onClick={() => setParams(tb.key === 'announcements' ? {} : { tab: tb.key }, { replace: true })}
            >
              {tb.key === 'announcements' && <Megaphone className="h-4 w-4" aria-hidden="true" />}
              {tb.label}
            </button>
          ))}
        </div>
      </div>
      {tab === 'announcements' ? <Announcements /> : <NewsFeed key={tab} category={tab} />}
    </div>
  );
}
