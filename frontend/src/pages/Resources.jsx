import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Download, ExternalLink, Library, Search } from 'lucide-react';
import { api, qs } from '../lib/api';
import { CardSkeletons, EmptyState, ErrorState, PageHeader } from '../components/ui';

const CLASSES = Array.from({ length: 12 }, (_, i) => 12 - i);
// Core subjects first, language readers last.
const SUBJECT_ORDER = ['Mathematics', 'Science', 'EVS', 'Physics', 'Chemistry', 'Biology', 'Social Science', 'History', 'Geography', 'Political Science', 'Economics', 'Accountancy', 'Hindi', 'English'];
const subjectRank = (s) => (SUBJECT_ORDER.indexOf(s) + 1 || SUBJECT_ORDER.length + 1);
const LANGUAGES = ['Hindi', 'English'];

function NcertTable({ books, t }) {
  const byClass = useMemo(() => {
    const groups = new Map();
    const sorted = [...books].sort((a, b) => subjectRank(a.subject) - subjectRank(b.subject) || a.medium.localeCompare(b.medium));
    for (const b of sorted) {
      if (!groups.has(b.class_level)) groups.set(b.class_level, []);
      groups.get(b.class_level).push(b);
    }
    return [...groups.entries()];
  }, [books]);

  return (
    <div className="space-y-6">
      {byClass.map(([cls, list]) => (
        // Off-screen classes skip layout and paint until scrolled to (194 rows otherwise cost ~300 ms on slow phones).
        <section key={cls} className="card overflow-hidden [contain-intrinsic-size:auto_900px] [content-visibility:auto]" aria-labelledby={`class-${cls}`}>
          <h2 id={`class-${cls}`} className="card-header card-title">
            {t('common.class', { n: cls })}
            <span className="text-sm font-normal text-slate-500 dark:text-slate-400">{t('resources.count', { count: list.length })}</span>
          </h2>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {list.map((b) => (
              <li key={b.id} className="flex items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900 dark:text-white" lang={b.medium === 'hindi' ? 'hi' : 'en'}>
                    {b.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {LANGUAGES.includes(b.subject)
                      ? t(`resources.${b.subject.toLowerCase()}`)
                      : `${b.subject} · ${b.medium === 'hindi' ? t('resources.hindi') : t('resources.english')}`}
                  </p>
                </div>
                <a href={b.url} className="btn btn-secondary btn-sm shrink-0" aria-label={t('resources.downloadLabel', { title: b.title })} rel="noreferrer">
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{t('resources.download')}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function Resources() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'other' ? 'other' : 'ncert';
  const classLevel = params.get('class') ?? '';
  const medium = params.get('medium') ?? '';
  const [search, setSearch] = useState('');

  const update = (key, value) =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });

  const filters = tab === 'ncert' ? { category: 'NCERT', class_level: classLevel, medium } : {};
  const query = useQuery({ queryKey: ['resources', filters], queryFn: () => api.get(`/api/resources${qs(filters)}`) });

  const needle = search.trim().toLowerCase();
  const rows = (query.data ?? []).filter(
    (r) => (tab === 'ncert' || r.category !== 'NCERT') && (!needle || `${r.title} ${r.subject ?? ''} ${r.description ?? ''}`.toLowerCase().includes(needle)),
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <PageHeader title={t('resources.title')} subtitle={t('resources.subtitle')} />

      <div className="mb-5 inline-flex rounded-card bg-slate-100 p-1 dark:bg-slate-800" role="tablist">
        {[
          ['ncert', t('resources.ncert')],
          ['other', t('resources.other')],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => update('tab', key === 'ncert' ? '' : key)}
            className={`rounded-[10px] px-4 py-2 text-sm font-semibold transition ${
              tab === key ? 'bg-white text-primary-700 shadow-sm dark:bg-slate-900 dark:text-primary-300' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input type="search" className="input pl-10" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('resources.search')} aria-label={t('resources.search')} />
        </div>
        {tab === 'ncert' && (
          <>
            <select className="input" value={classLevel} onChange={(e) => update('class', e.target.value)} aria-label={t('resources.class')}>
              <option value="">{t('resources.allClasses')}</option>
              {CLASSES.map((c) => (
                <option key={c} value={c}>
                  {t('common.class', { n: c })}
                </option>
              ))}
            </select>
            <select className="input" value={medium} onChange={(e) => update('medium', e.target.value)} aria-label={t('resources.medium')}>
              <option value="">
                {t('resources.medium')}: {t('common.all')}
              </option>
              <option value="english">{t('resources.english')}</option>
              <option value="hindi">{t('resources.hindi')}</option>
            </select>
          </>
        )}
      </div>

      {query.isPending ? (
        <div className="space-y-4">
          <CardSkeletons count={3} className="h-48" />
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : rows.length === 0 ? (
        <div className="card">
          <EmptyState icon={Library} title={t('resources.empty')} />
        </div>
      ) : tab === 'ncert' ? (
        <>
          <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">{t('resources.zipNote')}</p>
          <NcertTable books={rows} t={t} />
        </>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id} className="card flex flex-col p-5">
              <span className="badge badge-indigo self-start">{r.category}</span>
              <h2 className="mt-3 text-base font-semibold">{r.title}</h2>
              {r.description && <p className="mt-1 flex-1 text-sm text-slate-600 dark:text-slate-400">{r.description}</p>}
              <a href={r.url} target="_blank" rel="noreferrer" className="link mt-4 inline-flex items-center gap-1 text-sm">
                {t('resources.open')} <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">{r.title}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
