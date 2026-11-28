import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Check, Copy, Lock, Pencil, Search, Trash2, Unlock, Users } from 'lucide-react';
import { api, ApiError, qs } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { Avatar, EmptyState, ErrorState, Field, Modal, RoleBadge, Spinner, StatusBadge } from '../../components/ui';
import MentorFields, { EMPTY_MENTOR, MENTOR_KEYS } from '../../components/MentorFields';
import { useAdminAction } from './useAdminAction';

const ROLES = ['student', 'guider', 'tutor', 'admin'];
const pick = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj?.[k] ?? '']));

function EditUser({ userId, onClose }) {
  const { t } = useTranslation();
  const detail = useQuery({ queryKey: ['admin', 'user', userId], queryFn: () => api.get(`/api/admin/users/${userId}`) });
  if (detail.isPending) return <div className="flex justify-center py-10"><Spinner /></div>;
  if (detail.isError) return <ErrorState error={detail.error} onRetry={detail.refetch} />;
  return <EditForm user={detail.data} onClose={onClose} t={t} />;
}

function EditForm({ user, onClose, t }) {
  const isMentor = user.role === 'guider' || user.role === 'tutor';
  const [account, setAccount] = useState(pick(user, ['name', 'phone', 'bio']));
  const [mentor, setMentor] = useState({ ...pick(user, MENTOR_KEYS), mentor_type: user.mentor_type ?? 'mentor_only' });
  const [errors, setErrors] = useState({});
  const action = useAdminAction([['admin'], ['guiders'], ['tutors']]);

  const save = (e) => {
    e.preventDefault();
    action.mutate(
      { method: 'patch', path: `/api/admin/users/${user.id}`, body: isMentor ? { ...account, ...mentor } : account, success: t('admin.userSaved') },
      { onSuccess: onClose, onError: (err) => err instanceof ApiError && setErrors(err.fieldErrors) },
    );
  };

  return (
    <form className="space-y-4" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('auth.name')} error={errors.name}>
          {({ id, invalid }) => <input id={id} required className="input" aria-invalid={invalid} value={account.name} onChange={(e) => setAccount({ ...account, name: e.target.value })} />}
        </Field>
        <Field label={t('profile.phone')} error={errors.phone}>
          {({ id, invalid }) => <input id={id} className="input" aria-invalid={invalid} value={account.phone} onChange={(e) => setAccount({ ...account, phone: e.target.value })} />}
        </Field>
        <Field label={t('profile.bio')} error={errors.bio} className="sm:col-span-2">
          {({ id }) => <textarea id={id} rows={2} className="input" value={account.bio} onChange={(e) => setAccount({ ...account, bio: e.target.value })} />}
        </Field>
      </div>
      {isMentor && <MentorFields value={mentor} onChange={setMentor} role={user.role} errors={errors} />}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="btn btn-primary" disabled={action.isPending}>
          {action.isPending && <Spinner className="h-4 w-4" />} {t('common.save')}
        </button>
      </div>
    </form>
  );
}

export default function AdminUsers() {
  const { t, i18n } = useTranslation();
  const { user: me } = useAuth();
  const [filters, setFilters] = useState({ role: '', status: '', search: '' });
  const [editing, setEditing] = useState(null);
  const list = useQuery({
    queryKey: ['admin', 'users', filters],
    queryFn: () => api.get(`/api/admin/users${qs(filters)}`),
    placeholderData: keepPreviousData,
  });
  const action = useAdminAction([['admin'], ['guiders'], ['tutors']]);

  return (
    <div className="space-y-4">
      <div className="card grid gap-3 p-4 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input type="search" className="input pl-10" placeholder={t('admin.searchUsers')} aria-label={t('admin.searchUsers')} value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        </div>
        <select className="input" aria-label={t('admin.filterRole')} value={filters.role} onChange={(e) => setFilters({ ...filters, role: e.target.value })}>
          <option value="">
            {t('admin.filterRole')}: {t('common.all')}
          </option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {t(`common.roles.${r}`)}
            </option>
          ))}
        </select>
        <select className="input" aria-label={t('admin.filterStatus')} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">
            {t('admin.filterStatus')}: {t('common.all')}
          </option>
          {['approved', 'pending', 'rejected'].map((s) => (
            <option key={s} value={s}>
              {t(`common.status.${s}`)}
            </option>
          ))}
        </select>
      </div>

      {list.isError ? (
        <ErrorState error={list.error} onRetry={list.refetch} />
      ) : list.isPending ? (
        <div className="skeleton h-96" />
      ) : list.data.length === 0 ? (
        <div className="card">
          <EmptyState icon={Users} title={t('directory.empty')} />
        </div>
      ) : (
        <div className={`card overflow-x-auto ${list.isPlaceholderData ? 'opacity-60' : ''}`}>
          <table className="table min-w-[760px]">
            <thead>
              <tr>
                <th scope="col">{t('admin.name')}</th>
                <th scope="col">{t('admin.role')}</th>
                <th scope="col">{t('admin.status')}</th>
                <th scope="col">{t('admin.joined')}</th>
                <th scope="col" className="text-right">
                  {t('admin.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((u) => {
                const isMentor = u.role === 'guider' || u.role === 'tutor';
                const self = u.id === me.id;
                return (
                  <tr key={u.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar name={u.name} photo={u.photo} size="h-9 w-9 text-xs" />
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-white">
                            {u.name} {u.is_demo && <span className="badge badge-cyan ml-1">{t('admin.demo')}</span>}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {u.email}
                            {!u.can_sign_in && ` · ${t('admin.noLogin')}`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td>
                      {self ? (
                        <RoleBadge role={u.role} />
                      ) : (
                        <select
                          className="input w-auto py-1.5 text-xs"
                          aria-label={`${t('admin.changeRole')}: ${u.name}`}
                          value={u.role}
                          disabled={action.isPending}
                          onChange={(e) => action.mutate({ method: 'put', path: `/api/admin/users/${u.id}/role`, body: { role: e.target.value }, success: t('admin.userSaved') })}
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {t(`common.roles.${r}`)}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="whitespace-nowrap text-slate-500 dark:text-slate-400">{formatDate(u.created_at, i18n.language)}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <button type="button" className="btn btn-ghost p-2" aria-label={t('admin.editUser', { name: u.name })} onClick={() => setEditing(u)}>
                          <Pencil className="h-4 w-4" />
                        </button>
                        {isMentor && (
                          <button
                            type="button"
                            className="btn btn-ghost p-2"
                            aria-label={`${u.profile_locked ? t('admin.unlock') : t('admin.lock')}: ${u.name}`}
                            title={u.profile_locked ? t('admin.unlock') : t('admin.lock')}
                            onClick={() => action.mutate({ method: 'put', path: `/api/admin/users/${u.id}/lock`, body: { locked: !u.profile_locked }, success: t('admin.userSaved') })}
                          >
                            {u.profile_locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                          </button>
                        )}
                        {!self && (
                          <button
                            type="button"
                            className="btn btn-ghost p-2 text-red-600 dark:text-red-400"
                            aria-label={`${t('common.delete')}: ${u.name}`}
                            onClick={() => window.confirm(t('admin.deleteUser', { name: u.name })) && action.mutate({ method: 'delete', path: `/api/admin/users/${u.id}`, success: t('admin.deleted') })}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={t('admin.editUser', { name: editing?.name })} size="max-w-2xl">
        {editing && <EditUser userId={editing.id} onClose={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}

export function AddMentor({ onCreated }) {
  const { t } = useTranslation();
  const [role, setRole] = useState('tutor');
  const [account, setAccount] = useState({ name: '', email: '', phone: '' });
  const [mentor, setMentor] = useState(EMPTY_MENTOR);
  const [errors, setErrors] = useState({});
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);
  const action = useAdminAction([['admin'], ['guiders'], ['tutors']]);

  const submit = (e) => {
    e.preventDefault();
    setErrors({});
    const profile = Object.fromEntries(Object.entries(mentor).filter(([, v]) => v !== ''));
    action.mutate(
      { method: 'post', path: '/api/admin/mentors', body: { ...account, ...profile, role } },
      {
        onSuccess: (res) => {
          setCreated(res);
          setAccount({ name: '', email: '', phone: '' });
          setMentor(EMPTY_MENTOR);
        },
        onError: (err) => err instanceof ApiError && setErrors(err.fieldErrors),
      },
    );
  };

  const copy = async () => {
    await navigator.clipboard.writeText(created.tempPassword);
    setCopied(true);
  };

  return (
    <form className="card max-w-3xl space-y-5 p-6" onSubmit={submit}>
      <div>
        <h2 className="card-title">{t('admin.addTitle')}</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t('admin.addText')}</p>
      </div>
      <fieldset>
        <legend className="label">{t('admin.addAs')}</legend>
        <div className="flex gap-2">
          {['tutor', 'guider'].map((r) => (
            <button key={r} type="button" className="chip" aria-pressed={role === r} onClick={() => setRole(r)}>
              {t(`common.roles.${r}`)}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('auth.name')} error={errors.name}>
          {({ id, invalid }) => <input id={id} required minLength={2} className="input" aria-invalid={invalid} value={account.name} onChange={(e) => setAccount({ ...account, name: e.target.value })} />}
        </Field>
        <Field label={t('auth.email')} error={errors.email}>
          {({ id, invalid }) => <input id={id} type="email" required className="input" aria-invalid={invalid} value={account.email} onChange={(e) => setAccount({ ...account, email: e.target.value })} />}
        </Field>
        <Field label={t('profile.phone')} error={errors.phone}>
          {({ id, invalid }) => <input id={id} type="tel" className="input" aria-invalid={invalid} value={account.phone} onChange={(e) => setAccount({ ...account, phone: e.target.value })} />}
        </Field>
      </div>
      <MentorFields value={mentor} onChange={setMentor} role={role} errors={errors} />
      <button type="submit" className="btn btn-primary" disabled={action.isPending}>
        {action.isPending && <Spinner className="h-4 w-4" />} {t('admin.create')}
      </button>

      <Modal
        open={Boolean(created)}
        onClose={() => {
          setCreated(null);
          setCopied(false);
          onCreated?.();
        }}
        title={t('admin.created')}
      >
        {created && (
          <div className="space-y-4">
            <p className="text-sm">{t('admin.tempPassword', { name: created.user.name })}</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-card bg-slate-100 px-3 py-2 font-mono text-base dark:bg-slate-800">{created.tempPassword}</code>
              <button type="button" className="btn btn-secondary" onClick={copy}>
                {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {copied ? t('admin.copied') : t('admin.copy')}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </form>
  );
}
