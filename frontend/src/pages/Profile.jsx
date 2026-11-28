import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Alert, Field, PageHeader, RoleBadge, Spinner } from '../components/ui';
import MentorFields, { MENTOR_KEYS } from '../components/MentorFields';
import PhotoUpload from '../components/PhotoUpload';

const pick = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj[k] ?? '']));

function DetailsForm({ user }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const isMentor = user.role === 'guider' || user.role === 'tutor';
  const locked = isMentor && user.profile_locked;
  const [account, setAccount] = useState(pick(user, ['name', 'phone', 'bio', 'school', 'class_level']));
  const [mentor, setMentor] = useState({ ...pick(user, MENTOR_KEYS), mentor_type: user.mentor_type ?? 'mentor_only' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await api.put('/api/me', isMentor ? { ...account, ...mentor } : account);
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      toast.success(t('profile.saved'));
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const set = (key) => (e) => setAccount({ ...account, [key]: e.target.value });

  return (
    <form className="card p-6" onSubmit={save}>
      <h2 className="text-lg font-semibold">{t('profile.details')}</h2>
      <div className="mt-4 space-y-4">
        {locked && (
          <Alert kind="warning">
            <span className="inline-flex items-start gap-2">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {t('profile.locked')}
            </span>
          </Alert>
        )}
        {isMentor && !locked && !user.is_demo && <Alert kind="info">{t('profile.oneEdit')}</Alert>}
        <fieldset disabled={locked || busy} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('auth.name')} error={errors.name}>
              {({ id, invalid }) => <input id={id} className="input" aria-invalid={invalid} value={account.name} onChange={set('name')} required minLength={2} />}
            </Field>
            <Field label={t('profile.phone')} error={errors.phone}>
              {({ id, invalid }) => <input id={id} type="tel" className="input" aria-invalid={invalid} value={account.phone} onChange={set('phone')} autoComplete="tel" />}
            </Field>
            {user.role === 'student' && (
              <>
                <Field label={t('profile.school')} error={errors.school}>
                  {({ id, invalid }) => <input id={id} className="input" aria-invalid={invalid} value={account.school} onChange={set('school')} />}
                </Field>
                <Field label={t('profile.classLevel')} error={errors.class_level}>
                  {({ id }) => (
                    <select id={id} className="input" value={account.class_level ?? ''} onChange={set('class_level')}>
                      <option value="">–</option>
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {t('common.class', { n })}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              </>
            )}
            <Field label={t('profile.bio')} error={errors.bio} className="sm:col-span-2">
              {({ id, invalid }) => <textarea id={id} rows={3} maxLength={500} className="input" aria-invalid={invalid} value={account.bio} onChange={set('bio')} />}
            </Field>
          </div>
          {isMentor && <MentorFields value={mentor} onChange={setMentor} role={user.role} errors={errors} />}
        </fieldset>
        {!locked && (
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />} {busy ? t('common.saving') : t('common.save')}
          </button>
        )}
      </div>
    </form>
  );
}

function PasswordForm({ user }) {
  const { t } = useTranslation();
  const { getClient } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) return setError(t('auth.passwordShort'));
    if (form.password !== form.confirm) return setError(t('auth.passwordMismatch'));
    setBusy(true);
    setError('');
    const supabase = await getClient();
    const { error: err } = await supabase.auth.updateUser({ password: form.password });
    setBusy(false);
    if (err) return setError(err.message);
    setForm({ password: '', confirm: '' });
    toast.success(t('profile.passwordSaved'));
  };

  return (
    <form className="card p-6" onSubmit={save}>
      <h2 className="text-lg font-semibold">{t('profile.password')}</h2>
      {user.is_demo ? (
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">{t('profile.demoNote')}</p>
      ) : (
        <div className="mt-4 space-y-4">
          {error && <Alert>{error}</Alert>}
          <Field label={t('auth.newPassword')}>
            {({ id }) => <input id={id} type="password" autoComplete="new-password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}
          </Field>
          <Field label={t('auth.confirm')}>
            {({ id }) => <input id={id} type="password" autoComplete="new-password" className="input" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />}
          </Field>
          <button type="submit" className="btn btn-secondary" disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />} {t('auth.savePassword')}
          </button>
        </div>
      )}
    </form>
  );
}

export default function Profile() {
  const { t } = useTranslation();
  const { user, refreshUser } = useAuth();
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <PageHeader title={t('profile.title')} />
      <div className="space-y-6">
        <div className="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <PhotoUpload user={user} onUploaded={refreshUser} />
          <div className="text-sm sm:text-right">
            <p className="font-medium text-slate-900 dark:text-white">{user.email}</p>
            <div className="mt-1">
              <RoleBadge role={user.role} />
            </div>
          </div>
        </div>
        {user.is_demo && <Alert kind="info">{t('profile.demoNote')}</Alert>}
        <DetailsForm key={user.profile_locked ? 'locked' : 'open'} user={user} />
        <PasswordForm user={user} />
      </div>
    </div>
  );
}
