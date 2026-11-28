import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Code, GraduationCap, Languages, LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../lib/socket';
import { Avatar } from './ui';

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="eduSaathi home">
      <span className="flex h-9 w-9 items-center justify-center rounded-card bg-primary-600 text-white shadow-sm">
        <GraduationCap className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
        edu<span className="text-primary-600 dark:text-primary-400">Saathi</span>
      </span>
    </Link>
  );
}

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light');
    } catch {
      // Private mode: the choice just won't persist.
    }
  };
  return [dark, toggle];
}

// Shows a toast for incoming messages anywhere in the app, except in the open conversation.
function useMessageToasts(user) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const location = useLocation();
  const socket = useSocket();

  useEffect(() => {
    if (!user || !socket) return undefined;
    const onMessage = (m) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      if (m.sender_id === user.id) return;
      queryClient.invalidateQueries({ queryKey: ['me'] });
      if (location.pathname !== `/messages/${m.sender_id}`) {
        toast.message(m.content.slice(0, 120), t('chat.newMessage', { name: m.sender_name }));
      }
    };
    socket.on('message:new', onMessage);
    return () => {
      socket.off('message:new', onMessage);
    };
  }, [socket, user, location.pathname, queryClient, toast, t]);
}

const navClass = ({ isActive }) =>
  `relative rounded-card px-3 py-2 text-sm font-medium transition ${
    isActive
      ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
  }`;

export default function Layout() {
  const { t, i18n } = useTranslation();
  const { user, signOut } = useAuth();
  const [dark, toggleTheme] = useTheme();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useMessageToasts(user);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const unread = user?.unread_messages ?? 0;
  const links = [
    { to: '/', label: t('nav.home'), end: true },
    { to: '/guiders', label: t('nav.guiders') },
    { to: '/tutors', label: t('nav.tutors') },
    { to: '/resources', label: t('nav.resources') },
    { to: '/notifications', label: t('nav.notifications') },
  ];
  if (user) links.push({ to: '/messages', label: t('nav.messages'), badge: unread });
  if (user?.role === 'admin') links.push({ to: '/admin', label: t('nav.admin') });

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const navItems = links.map((l) => (
    <NavLink key={l.to} to={l.to} end={l.end} className={navClass}>
      {l.label}
      {l.badge > 0 && (
        <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-accent-700 px-1.5 text-[11px] font-semibold text-white">
          <span aria-hidden="true">{l.badge}</span>
          <span className="sr-only">{t('nav.unread', { count: l.badge })}</span>
        </span>
      )}
    </NavLink>
  ));

  const toggles = (
    <>
      <button
        type="button"
        className="btn btn-ghost px-2.5"
        onClick={() => i18n.changeLanguage(i18n.language === 'hi' ? 'en' : 'hi')}
        aria-label={t('nav.languageLabel')}
        title={t('nav.languageLabel')}
      >
        <Languages className="h-4 w-4" aria-hidden="true" />
        <span lang={i18n.language === 'hi' ? 'en' : 'hi'}>{t('nav.language')}</span>
      </button>
      <button type="button" className="btn btn-ghost p-2.5" onClick={toggleTheme} aria-label={dark ? t('nav.light') : t('nav.dark')}>
        {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
    </>
  );

  const account = user ? (
    <div className="flex items-center gap-1">
      <Link
        to="/profile"
        className="flex items-center gap-2 rounded-card px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        aria-label={t('nav.profile')}
      >
        <Avatar name={user.name} photo={user.photo} size="h-8 w-8 text-xs" />
        <span className="max-w-32 truncate text-sm font-medium text-slate-900 dark:text-white">{user.name}</span>
      </Link>
      <button type="button" className="btn btn-ghost p-2.5" onClick={handleSignOut} aria-label={t('nav.signOut')} title={t('nav.signOut')}>
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  ) : (
    <div className="flex items-center gap-2">
      <Link to="/login" className="btn btn-secondary">
        {t('nav.signIn')}
      </Link>
      <Link to="/register" className="btn btn-primary">
        {t('nav.signUp')}
      </Link>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-card focus:bg-white focus:px-4 focus:py-2 focus:shadow-lift">
        {t('nav.skip')}
      </a>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
            {navItems}
          </nav>
          <div className="hidden items-center gap-1 lg:flex">
            {toggles}
            {account}
          </div>
          <button
            type="button"
            className="btn btn-ghost p-2 lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {open && (
          <div id="mobile-nav" className="border-t border-slate-200 px-4 py-3 lg:hidden dark:border-slate-800">
            <nav className="flex flex-col gap-1" aria-label="Mobile">
              {navItems}
            </nav>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="flex items-center gap-1">{toggles}</div>
              {account}
            </div>
          </div>
        )}
      </header>

      {/* min-height keeps the footer below the fold while pages load, so it never jumps (CLS). */}
      <main id="main" className="min-h-[calc(100dvh-4rem)] flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[2fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-3 max-w-sm text-sm text-slate-600 dark:text-slate-400">{t('footer.tagline')}</p>
          </div>
          <div>
            <h2 className="text-sm font-semibold">{t('footer.explore')}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {links.slice(1, 5).map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-slate-600 hover:text-primary-700 dark:text-slate-400 dark:hover:text-primary-300">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold">{t('footer.account')}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to={user ? '/profile' : '/login'} className="text-slate-600 hover:text-primary-700 dark:text-slate-400 dark:hover:text-primary-300">
                  {user ? t('nav.profile') : t('nav.signIn')}
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/arjunkadampatil/eduSaathi"
                  className="inline-flex items-center gap-1.5 text-slate-600 hover:text-primary-700 dark:text-slate-400 dark:hover:text-primary-300"
                  rel="noreferrer"
                  target="_blank"
                >
                  <Code className="h-4 w-4" aria-hidden="true" /> {t('footer.source')}
                </a>
              </li>
            </ul>
          </div>
        </div>
        <p className="border-t border-slate-200 px-4 py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {t('footer.credits')}
        </p>
      </footer>
    </div>
  );
}
