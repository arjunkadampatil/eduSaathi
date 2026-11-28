import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpenCheck, GraduationCap, KeyRound, ShieldCheck, UserRound, Users } from 'lucide-react';
import { useAuth, homeFor } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { supabaseConfigured } from '../lib/supabase';
import { Alert, Field, Spinner } from '../components/ui';
import MentorFields, { EMPTY_MENTOR } from '../components/MentorFields';

export const DEMO_PASSWORD = 'Demo@1234';
const DEMO = [
  { key: 'student', email: 'student@edusaathi.dev', icon: GraduationCap },
  { key: 'guider', email: 'guider@edusaathi.dev', icon: UserRound },
  { key: 'tutor', email: 'tutor@edusaathi.dev', icon: BookOpenCheck },
  { key: 'admin', email: 'admin@edusaathi.dev', icon: ShieldCheck },
];

function AuthShell({ title, subtitle, children, aside }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_1fr] lg:py-16">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-slate-600 dark:text-slate-400">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {aside}
    </div>
  );
}

function errorMessage(err, t) {
  if (err.code === 'ACCOUNT_PENDING') return t('auth.pending');
  if (err.code === 'ACCOUNT_REJECTED') return `${t('auth.rejected')}${err.message.replace(/^rejected/, '')}.`;
  return err.message;
}

export function Login() {
  const { t } = useTranslation();
  const { signIn, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');

  const destination = (role) => location.state?.from ?? homeFor(role);

  useEffect(() => {
    if (user && !busy) navigate(destination(user.role), { replace: true });
  });

  const submit = async (email, password, who) => {
    setError('');
    setBusy(who);
    try {
      const profile = await signIn(email, password);
      navigate(destination(profile.role), { replace: true });
    } catch (err) {
      setError(errorMessage(err, t));
      setBusy(null);
    }
  };

  const aside = (
    <aside className="card h-fit border-primary-200 bg-primary-50/60 p-6 dark:border-primary-500/30 dark:bg-primary-500/5" aria-labelledby="demo-title">
      <h2 id="demo-title" className="flex items-center gap-2 text-base font-semibold text-primary-800 dark:text-primary-200">
        <KeyRound className="h-5 w-5" aria-hidden="true" /> {t('auth.demoTitle')}
      </h2>
      <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
        {t('auth.demoText')} <code className="rounded bg-white px-1.5 py-0.5 font-mono dark:bg-slate-900">{DEMO_PASSWORD}</code>
      </p>
      <div className="mt-4 grid gap-2">
        {DEMO.map(({ key, email, icon: Icon }) => (
          <button
            key={key}
            type="button"
            disabled={busy !== null || !supabaseConfigured}
            onClick={() => submit(email, DEMO_PASSWORD, key)}
            className="flex items-center gap-3 rounded-card border border-primary-200 bg-white px-3 py-2.5 text-left text-sm transition hover:border-primary-400 hover:shadow-soft disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-primary-500"
          >
            <Icon className="h-5 w-5 shrink-0 text-primary-600 dark:text-primary-400" aria-hidden="true" />
            <span className="flex-1">
              <span className="block font-semibold text-slate-900 dark:text-white">{t(`common.roles.${key}`)}</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono">{email}</span> · {t(`auth.demo.${key}`)}
              </span>
            </span>
            {busy === key && <Spinner className="h-4 w-4" />}
          </button>
        ))}
      </div>
    </aside>
  );

  return (
    <AuthShell title={t('auth.loginTitle')} subtitle={t('auth.loginSub')} aside={aside}>
      {!supabaseConfigured && <Alert kind="warning">{t('auth.notConfigured')}</Alert>}
      <form
        className="mt-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(form.email, form.password, 'form');
        }}
      >
        {error && <Alert>{error}</Alert>}
        <Field label={t('auth.email')}>
          {({ id }) => (
            <input id={id} type="email" autoComplete="email" required className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          )}
        </Field>
        <Field label={t('auth.password')}>
          {({ id }) => (
            <input id={id} type="password" autoComplete="current-password" required className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          )}
        </Field>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="link text-sm">
            {t('auth.forgot')}
          </Link>
        </div>
        <button type="submit" className="btn btn-primary w-full" disabled={busy !== null || !supabaseConfigured}>
          {busy === 'form' && <Spinner className="h-4 w-4" />}
          {busy === 'form' ? t('auth.signingIn') : t('auth.signIn')}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
        {t('auth.noAccount')}{' '}
        <Link to="/register" className="link">
          {t('auth.createAccount')}
        </Link>
      </p>
    </AuthShell>
  );
}

export function Register() {
  const { t } = useTranslation();
  const { signUp, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', asGuider: params.get('as') === 'guider' });
  const [mentor, setMentor] = useState(EMPTY_MENTOR);
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => {
    if (user) navigate('/', { replace: true });
  }, [user, navigate]);

  const basicsValid = () => {
    if (form.password.length < 8) return t('auth.passwordShort');
    if (form.password !== form.confirm) return t('auth.passwordMismatch');
    return '';
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const problem = basicsValid();
    if (problem) return setError(problem);
    if (form.asGuider && step === 1) return setStep(2);
    setBusy(true);
    try {
      const { needsConfirmation } = await signUp({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        asGuider: form.asGuider,
        mentor: Object.fromEntries(Object.entries(mentor).filter(([, v]) => v !== '')),
      });
      if (form.asGuider) setDone(needsConfirmation ? `${t('auth.checkEmail')} ${t('auth.applied')}` : t('auth.applied'));
      else if (needsConfirmation) setDone(t('auth.checkEmail'));
      else {
        toast.success(t('auth.welcome'));
        navigate('/');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <AuthShell title={t('auth.registerTitle')}>
        <Alert kind="success">{done}</Alert>
        <Link to="/login" className="btn btn-primary mt-6">
          {t('auth.backToLogin')}
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={step === 2 ? t('auth.mentorTitle') : t('auth.registerTitle')}
      subtitle={step === 2 ? t('auth.mentorSub') : t('auth.registerSub')}
      aside={
        <aside className="hidden h-fit rounded-card bg-gradient-to-br from-primary-600 to-accent-700 p-8 text-white lg:block">
          <Users className="h-8 w-8" aria-hidden="true" />
          <h2 className="mt-4 text-2xl font-bold text-white">{t('home.ctaTitle')}</h2>
          <p className="mt-2 text-primary-50">{t('home.ctaText')}</p>
        </aside>
      }
    >
      {!supabaseConfigured && <Alert kind="warning">{t('auth.notConfigured')}</Alert>}
      <form className="mt-4 space-y-4" onSubmit={submit} noValidate={step === 2}>
        {error && <Alert>{error}</Alert>}
        {step === 1 ? (
          <>
            <Field label={t('auth.name')}>
              {({ id }) => <input id={id} required minLength={2} autoComplete="name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
            </Field>
            <Field label={t('auth.email')}>
              {({ id }) => <input id={id} type="email" required autoComplete="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('auth.password')} hint={t('auth.passwordShort')}>
                {({ id }) => <input id={id} type="password" required minLength={8} autoComplete="new-password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}
              </Field>
              <Field label={t('auth.confirm')}>
                {({ id }) => <input id={id} type="password" required autoComplete="new-password" className="input" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />}
              </Field>
            </div>
            <fieldset>
              <legend className="label">{t('auth.joinAs')}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  [false, t('auth.asStudent')],
                  [true, t('auth.asGuider')],
                ].map(([value, label]) => (
                  <label
                    key={label}
                    className="flex cursor-pointer items-center gap-2 rounded-card border border-slate-200 px-3 py-2.5 text-sm has-[:checked]:border-primary-500 has-[:checked]:bg-primary-50 dark:border-slate-700 dark:has-[:checked]:bg-primary-500/10"
                  >
                    <input type="radio" name="joinAs" className="accent-primary-600" checked={form.asGuider === value} onChange={() => setForm({ ...form, asGuider: value })} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        ) : (
          <MentorFields value={mentor} onChange={setMentor} />
        )}
        <div className="flex gap-3">
          {step === 2 && (
            <button type="button" className="btn btn-secondary" onClick={() => setStep(1)} disabled={busy}>
              {t('common.back')}
            </button>
          )}
          <button type="submit" className="btn btn-primary flex-1" disabled={busy || !supabaseConfigured}>
            {busy && <Spinner className="h-4 w-4" />}
            {busy ? t('auth.registering') : form.asGuider ? (step === 1 ? t('auth.next') : t('auth.apply')) : t('auth.register')}
          </button>
        </div>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
        {t('auth.haveAccount')}{' '}
        <Link to="/login" className="link">
          {t('auth.signIn')}
        </Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const { t } = useTranslation();
  const { getClient } = useAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const supabase = await getClient();
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    if (err && err.status !== 429) setError(err.message);
    else setSent(true);
  };

  return (
    <AuthShell title={t('auth.forgotTitle')} subtitle={t('auth.forgotSub')}>
      {sent ? (
        <Alert kind="success">{t('auth.linkSent')}</Alert>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          {error && <Alert>{error}</Alert>}
          <Field label={t('auth.email')}>
            {({ id }) => <input id={id} type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />} {t('auth.sendLink')}
          </button>
        </form>
      )}
      <Link to="/login" className="link mt-6 inline-block text-sm">
        {t('auth.backToLogin')}
      </Link>
    </AuthShell>
  );
}

export function ResetPassword() {
  const { t } = useTranslation();
  const { getClient } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [ready, setReady] = useState(null);
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Supabase signs the visitor in from the link in the URL and emits PASSWORD_RECOVERY.
  useEffect(() => {
    let subscription;
    getClient().then((supabase) => {
      subscription = supabase.auth.onAuthStateChange((event) => {
        if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') setReady(true);
      }).data.subscription;
      supabase.auth.getSession().then(({ data: d }) => setReady((r) => r ?? Boolean(d.session)));
    });
    return () => subscription?.unsubscribe();
  }, [getClient]);

  const submit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) return setError(t('auth.passwordShort'));
    if (form.password !== form.confirm) return setError(t('auth.passwordMismatch'));
    setBusy(true);
    const supabase = await getClient();
    const { error: err } = await supabase.auth.updateUser({ password: form.password });
    setBusy(false);
    if (err) return setError(err.message);
    toast.success(t('auth.passwordSaved'));
    navigate('/');
  };

  return (
    <AuthShell title={t('auth.resetTitle')}>
      {ready === false ? (
        <>
          <Alert>{t('auth.resetInvalid')}</Alert>
          <Link to="/forgot-password" className="btn btn-primary mt-6">
            {t('auth.sendLink')}
          </Link>
        </>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          {error && <Alert>{error}</Alert>}
          <Field label={t('auth.newPassword')} hint={t('auth.passwordShort')}>
            {({ id }) => <input id={id} type="password" required autoComplete="new-password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}
          </Field>
          <Field label={t('auth.confirm')}>
            {({ id }) => <input id={id} type="password" required autoComplete="new-password" className="input" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />}
          </Field>
          <button type="submit" className="btn btn-primary w-full" disabled={busy || !ready}>
            {busy && <Spinner className="h-4 w-4" />} {t('auth.savePassword')}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
