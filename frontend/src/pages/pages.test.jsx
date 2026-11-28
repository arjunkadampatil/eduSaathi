import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderPage, mockFetch } from '../test/render';

const signIn = vi.fn();
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: null, status: 'anonymous', signIn }),
  homeFor: (role) => ({ admin: '/admin', guider: '/messages', tutor: '/messages' })[role] ?? '/',
}));
vi.mock('../lib/supabase', () => ({
  supabaseConfigured: true,
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
}));

const { Login } = await import('./Auth');
const { default: Directory } = await import('./Directory');
const { default: MentorCard } = await import('../components/MentorCard');

beforeEach(() => {
  vi.restoreAllMocks();
  signIn.mockReset();
});

describe('login page', () => {
  it('shows the demo password and signs in with one click, landing on the role home', async () => {
    signIn.mockResolvedValue({ role: 'admin' });
    renderPage(<Login />, { route: '/login' });
    expect(screen.getByText('Demo@1234')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^Admin/ }));
    expect(signIn).toHaveBeenCalledWith('admin@edusaathi.dev', 'Demo@1234');
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/admin'));
  });

  it('explains a pending guider application instead of a generic error', async () => {
    signIn.mockRejectedValue(Object.assign(new Error('pending'), { code: 'ACCOUNT_PENDING' }));
    renderPage(<Login />, { route: '/login' });
    await userEvent.type(screen.getByLabelText('Email'), 'new@guider.dev');
    await userEvent.type(screen.getByLabelText('Password'), 'whatever123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/still being reviewed/);
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
  });
});

describe('guider directory', () => {
  const people = [
    { id: 1, name: 'Sana Fatima', category: 'Medical', field: 'MBBS', city: 'Patna', achievements: 'NEET AIR 2310, Mentor' },
    { id: 2, name: 'Ankit Raj', category: 'Engineering', field: 'Mechanical', city: 'Ranchi', mentor_type: 'tutor_mentor' },
  ];

  it('lists guiders from the API with category chips and a result count', async () => {
    mockFetch((url) => (url.includes('categories') ? { body: [{ name: 'Medical', count: 1 }, { name: 'Engineering', count: 1 }] } : { body: people }));
    renderPage(<Directory kind="guiders" />, { route: '/guiders' });
    expect(await screen.findByRole('heading', { name: 'Sana Fatima' })).toBeInTheDocument();
    expect(screen.getByText('2 people')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Medical' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Also tutors')).toBeInTheDocument();
  });

  it('puts the category filter in the URL and sends it to the API', async () => {
    const fetchSpy = mockFetch((url) => (url.includes('categories') ? { body: [{ name: 'Medical', count: 1 }, { name: 'Law', count: 1 }] } : { body: people }));
    renderPage(<Directory kind="guiders" />, { route: '/guiders' });
    await userEvent.click(await screen.findByRole('button', { name: 'Medical' }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/guiders?category=Medical'));
    await waitFor(() => expect(fetchSpy.mock.calls.map(([u]) => String(u))).toContain('/api/guiders?category=Medical'));
  });

  it('offers to clear filters when nothing matches', async () => {
    mockFetch((url) => ({ body: url.includes('categories') ? [] : [] }));
    renderPage(<Directory kind="guiders" />, { route: '/guiders?search=zzz' });
    expect(await screen.findByText('Nobody matches that yet')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/guiders$/);
  });

  it('shows a retry button when the API fails', async () => {
    mockFetch(() => ({ status: 500, body: { error: { message: 'Database is down' } } }));
    renderPage(<Directory kind="guiders" />, { route: '/guiders' });
    expect(await screen.findByText('Database is down')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('mentor card', () => {
  it('links to the right profile and shows subjects for tutors', () => {
    renderPage(<MentorCard kind="tutors" person={{ id: 7, name: 'Meena Devi', subject: 'Hindi, Sanskrit', experience: '10 years', city: 'Patna' }} />);
    expect(screen.getByRole('link', { name: 'Meena Devi' })).toHaveAttribute('href', '/tutors/7');
    expect(screen.getByText('Hindi, Sanskrit · 10 years')).toBeInTheDocument();
  });
});
