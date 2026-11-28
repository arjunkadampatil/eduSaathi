import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Clock, ExternalLink, GraduationCap, Inbox, MessageCircle, RefreshCw, Trash2, UserCheck, Users } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { formatDate, timeAgo } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { useAdminAction } from './useAdminAction';
import { Alert, Avatar, EmptyState, ErrorState, Field, Modal, PageHeader, PageLoader, Spinner, StatCard } from '../../components/ui';

const AdminUsers = lazy(() => import('./AdminUsers'));
const AddMentor = lazy(() => import('./AdminUsers').then((m) => ({ default: m.AddMentor })));
const AdminResources = lazy(() => import('./AdminResources'));

function Applications() {
  const { t, i18n } = useTranslation();
  const list = useQuery({ queryKey: ['admin', 'users', { status: 'pending' }], queryFn: () => api.get('/api/admin/users?status=pending') });
  const action = useAdminAction([['admin'], ['guiders']]);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');

  if (list.isPending) return <div className="skeleton h-40" />;
  if (list.isError) return <ErrorState error={list.error} onRetry={list.refetch} />;

  return (
    <section className="card" aria-labelledby="apps-title">
      <div className="card-header">
        <h2 id="apps-title" className="card-title">
          {t('admin.applications')}
        </h2>
        <span className="badge badge-amber">{list.data.length}</span>
      </div>
      {list.data.length === 0 ? (
        <EmptyState icon={UserCheck} title={t('admin.noApplications')} />
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {list.data.map((u) => (
            <li key={u.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
              <Avatar name={u.name} photo={u.photo} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900 dark:text-white">{u.name}</p>
                <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                  {[u.field, u.category, u.city].filter(Boolean).join(' · ')} · {u.email}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <Clock className="mr-1 inline h-3 w-3" aria-hidden="true" />
                  {timeAgo(u.created_at, i18n.language)}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={action.isPending}
                  onClick={() => action.mutate({ method: 'put', path: `/api/admin/users/${u.id}/approve`, success: t('admin.approved', { name: u.name }) })}
                >
                  {t('admin.approve')}
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    setReason('');
                    setRejecting(u);
                  }}
                >
                  {t('admin.reject')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={Boolean(rejecting)} onClose={() => setRejecting(null)} title={t('admin.rejectTitle', { name: rejecting?.name })}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            action.mutate(
              { method: 'put', path: `/api/admin/users/${rejecting.id}/reject`, body: { reason }, success: t('admin.rejectedDone') },
              { onSuccess: () => setRejecting(null) },
            );
          }}
        >
          <Field label={t('admin.reason')}>
            {({ id }) => <textarea id={id} rows={3} required minLength={3} maxLength={300} className="input" value={reason} onChange={(e) => setReason(e.target.value)} />}
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => setRejecting(null)}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-danger" disabled={action.isPending}>
              {action.isPending && <Spinner className="h-4 w-4" />} {t('admin.reject')}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}

function Overview() {
  const { t } = useTranslation();
  const stats = useQuery({ queryKey: ['admin', 'stats'], queryFn: () => api.get('/api/admin/stats') });
  const cards = [
    ['students', GraduationCap],
    ['guiders', Users],
    ['tutors', BookOpen],
    ['pending', UserCheck],
    ['resources', BookOpen],
    ['messages', MessageCircle],
  ];
  return (
    <div className="space-y-6">
      {stats.isError ? (
        <ErrorState error={stats.error} onRetry={stats.refetch} />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {cards.map(([key, Icon]) => (
            <StatCard key={key} label={t(`admin.stats.${key}`)} value={stats.data?.[key] ?? '–'} icon={Icon} />
          ))}
        </div>
      )}
      <Applications />
    </div>
  );
}

function News() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const categories = useQuery({ queryKey: ['news-categories'], queryFn: () => api.get('/api/notifications/ai/categories') });
  const refresh = useMutation({
    mutationFn: (category) => api.post('/api/notifications/ai/refresh', { category }),
    onSuccess: (res) => {
      toast.success(t('admin.refreshed', { count: res.count, category: t(`updates.categories.${res.category}`) }));
      queryClient.invalidateQueries({ queryKey: ['news'] });
    },
    onError: (err) => toast.error(err.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['news-categories'] }),
  });

  if (categories.isPending) return <div className="skeleton h-64" />;
  if (categories.isError) return <ErrorState error={categories.error} onRetry={categories.refetch} />;
  return (
    <div className="space-y-4">
      <Alert kind="info">{t('admin.newsText')}</Alert>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{t('fields.category')}</th>
              <th scope="col">{t('admin.lastFetched')}</th>
              <th scope="col">{t('admin.items')}</th>
              <th scope="col">
                <span className="sr-only">{t('admin.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {categories.data.map((c) => (
              <tr key={c.key}>
                <td className="font-medium text-slate-900 dark:text-white">{t(`updates.categories.${c.key}`, { defaultValue: c.label })}</td>
                <td>
                  {c.fetchedAt ? timeAgo(c.fetchedAt, i18n.language) : t('admin.never')}
                  {c.status === 'error' && <span className="badge badge-red ml-2">{t('admin.fetchError')}</span>}
                </td>
                <td className="tabular-nums">{c.count}</td>
                <td className="text-right">
                  <button type="button" className="btn btn-secondary btn-sm" disabled={refresh.isPending} onClick={() => refresh.mutate(c.key)}>
                    <RefreshCw className={`h-4 w-4 ${refresh.isPending && refresh.variables === c.key ? 'animate-spin' : ''}`} aria-hidden="true" />
                    {t('admin.refresh')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Announcements() {
  const { t, i18n } = useTranslation();
  const list = useQuery({ queryKey: ['announcements'], queryFn: () => api.get('/api/notifications') });
  const action = useAdminAction([['announcements']]);
  const [form, setForm] = useState({ title: '', description: '', link: '' });
  const [errors, setErrors] = useState({});

  const post = (e) => {
    e.preventDefault();
    setErrors({});
    action.mutate(
      { method: 'post', path: '/api/notifications', body: form, success: t('admin.posted') },
      {
        onSuccess: () => setForm({ title: '', description: '', link: '' }),
        onError: (err) => err instanceof ApiError && setErrors(err.fieldErrors),
      },
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <form className="card h-fit space-y-4 p-5" onSubmit={post}>
        <h2 className="card-title">{t('admin.postTitle')}</h2>
        <Field label={t('admin.annTitle')} error={errors.title}>
          {({ id, invalid }) => <input id={id} required minLength={3} maxLength={200} className="input" aria-invalid={invalid} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />}
        </Field>
        <Field label={t('admin.annBody')} error={errors.description}>
          {({ id }) => <textarea id={id} rows={3} maxLength={1000} className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}
        </Field>
        <Field label={`${t('admin.annLink')} (${t('common.optional')})`} error={errors.link}>
          {({ id, invalid }) => <input id={id} type="url" className="input" aria-invalid={invalid} placeholder="https://" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} />}
        </Field>
        <button type="submit" className="btn btn-primary" disabled={action.isPending}>
          {action.isPending && <Spinner className="h-4 w-4" />} {t('admin.post')}
        </button>
      </form>
      <div className="card divide-y divide-slate-100 dark:divide-slate-800">
        {list.isPending && <div className="skeleton m-4 h-32" />}
        {list.isError && <ErrorState error={list.error} onRetry={list.refetch} />}
        {list.data?.length === 0 && <EmptyState icon={Inbox} title={t('updates.empty')} />}
        {list.data?.map((a) => (
          <div key={a.id} className="flex items-start gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">{formatDate(a.created_at, i18n.language)}</p>
              <p className="font-semibold text-slate-900 dark:text-white">{a.title}</p>
              {a.description && <p className="text-sm text-slate-600 dark:text-slate-400">{a.description}</p>}
              {a.link && (
                <a href={a.link} className="link inline-flex items-center gap-1 text-sm" target="_blank" rel="noreferrer">
                  {a.link} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
            <button
              type="button"
              className="btn btn-ghost p-2 text-red-600"
              aria-label={`${t('common.delete')}: ${a.title}`}
              onClick={() => window.confirm(t('common.confirmDelete')) && action.mutate({ method: 'delete', path: `/api/notifications/${a.id}`, success: t('admin.deleted') })}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

const TABS = ['overview', 'users', 'add', 'news', 'announcements', 'resources'];

export default function Admin() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'overview';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <PageHeader title={t('admin.title')} subtitle={t('admin.subtitle')} />
      <div className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-2" role="group" aria-label={t('admin.title')}>
          {TABS.map((key) => (
            <button key={key} type="button" className="chip" aria-pressed={tab === key} onClick={() => setParams(key === 'overview' ? {} : { tab: key }, { replace: true })}>
              {t(`admin.tabs.${key}`)}
            </button>
          ))}
        </div>
      </div>
      <Suspense fallback={<PageLoader />}>
        {tab === 'overview' && <Overview />}
        {tab === 'users' && <AdminUsers />}
        {tab === 'add' && <AddMentor onCreated={() => setParams({ tab: 'users' })} />}
        {tab === 'news' && <News />}
        {tab === 'announcements' && <Announcements />}
        {tab === 'resources' && <AdminResources />}
      </Suspense>
    </div>
  );
}
