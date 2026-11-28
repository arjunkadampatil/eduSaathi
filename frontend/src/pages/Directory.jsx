import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, Users } from 'lucide-react';
import { api, qs } from '../lib/api';
import MentorCard from '../components/MentorCard';
import { CardSkeletons, EmptyState, ErrorState, PageHeader } from '../components/ui';

export default function Directory({ kind }) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const category = params.get('category') ?? 'All';
  const [draft, setDraft] = useState(search);

  useEffect(() => {
    setDraft(search);
  }, [search]);

  // Debounce typing into the URL so the list updates without a query per keystroke.
  useEffect(() => {
    const id = setTimeout(() => {
      if (draft.trim() === search) return;
      setParams((p) => {
        const next = new URLSearchParams(p);
        if (draft.trim()) next.set('search', draft.trim());
        else next.delete('search');
        return next;
      }, { replace: true });
    }, 300);
    return () => clearTimeout(id);
  }, [draft, search, setParams]);

  const setCategory = (c) =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      if (c === 'All') next.delete('category');
      else next.set('category', c);
      return next;
    });

  const filters = { search, category };
  const list = useQuery({
    queryKey: [kind, filters],
    queryFn: () => api.get(`/api/${kind}${qs(filters)}`),
    placeholderData: keepPreviousData,
  });
  const categories = useQuery({ queryKey: [`${kind}-categories`], queryFn: () => api.get(`/api/${kind}/categories`) });

  const isGuiders = kind === 'guiders';
  const hasFilters = search || category !== 'All';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <PageHeader
        title={isGuiders ? t('directory.guidersTitle') : t('directory.tutorsTitle')}
        subtitle={isGuiders ? t('directory.guidersSub') : t('directory.tutorsSub')}
      />

      <div className="card mb-6 space-y-4 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            className="input pl-10"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={isGuiders ? t('directory.searchGuiders') : t('directory.searchTutors')}
            aria-label={isGuiders ? t('directory.searchGuiders') : t('directory.searchTutors')}
          />
        </div>
        {categories.isPending && <div className="skeleton h-10" />}
        {categories.data?.length > 1 && (
          // One scrollable row on phones keeps the height fixed while categories load (no layout shift).
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible" role="group" aria-label={t('fields.category')}>
            {[{ name: 'All' }, ...categories.data].map((c) => (
              <button key={c.name} type="button" className="chip shrink-0" aria-pressed={category === c.name} onClick={() => setCategory(c.name)}>
                {c.name === 'All' ? t('common.all') : c.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="mb-4 h-5 text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
        {list.data && t('directory.results', { count: list.data.length })}
      </p>

      {list.isError ? (
        <ErrorState error={list.error} onRetry={list.refetch} />
      ) : list.data?.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Users}
            title={t('directory.empty')}
            text={t('directory.emptyText')}
            action={
              hasFilters && (
                <button type="button" className="btn btn-secondary" onClick={() => setParams({})}>
                  {t('common.clear')}
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${list.isPlaceholderData ? 'opacity-60' : ''}`}>
          {list.isPending ? <CardSkeletons count={9} className="h-[196px]" /> : list.data.map((p) => <MentorCard key={p.id} person={p} kind={kind} headingLevel={2} />)}
        </div>
      )}
    </div>
  );
}
