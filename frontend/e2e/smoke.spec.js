import { test, expect } from '@playwright/test';

const DEMO_PASSWORD = 'Demo@1234';
const ROLES = [
  { role: 'Student', home: '/', links: ['Home', 'Guiders', 'Tutors', 'Books', 'Updates', 'Messages'] },
  { role: 'Guider', home: '/messages', links: ['Home', 'Guiders', 'Tutors', 'Books', 'Updates', 'Messages'] },
  { role: 'Tutor', home: '/messages', links: ['Home', 'Guiders', 'Tutors', 'Books', 'Updates', 'Messages'] },
  { role: 'Admin', home: '/admin', links: ['Home', 'Guiders', 'Tutors', 'Books', 'Updates', 'Messages', 'Admin'] },
];
const PATHS = { Home: '/', Guiders: '/guiders', Tutors: '/tutors', Books: '/resources', Updates: '/notifications', Messages: '/messages', Admin: '/admin' };

let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
});
test.afterEach(() => {
  expect(errors, 'uncaught errors in the page').toEqual([]);
});

const nav = (page) => page.getByRole('navigation', { name: 'Primary' });

async function expectPage(page, path) {
  await expect(page).toHaveURL(new RegExp(`${path === '/' ? '/$' : `${path}$`}`));
  await expect(page.locator('main h1').first()).toBeVisible();
}

async function signIn(page, role) {
  await page.goto('/login');
  await page.getByRole('button', { name: new RegExp(`^${role}\\b`) }).click();
}

test('visitors can browse every public page and switch to Hindi', async ({ page }) => {
  await page.goto('/');
  for (const name of ['Guiders', 'Tutors', 'Books', 'Updates', 'Home']) {
    await nav(page).getByRole('link', { name, exact: true }).click();
    await expectPage(page, PATHS[name]);
  }
  await nav(page).getByRole('link', { name: 'Guiders', exact: true }).click();
  await page.locator('main article a').first().click();
  await expect(page.getByRole('link', { name: 'Sign in to message' })).toBeVisible();

  await page.getByRole('button', { name: 'Switch to Hindi' }).click();
  await expect(nav(page).getByRole('link', { name: 'मार्गदर्शक' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
});

for (const { role, home, links } of ROLES) {
  test(`${role} demo login and every navbar link`, async ({ page }) => {
    await signIn(page, role);
    await expectPage(page, home);
    for (const name of links) {
      await nav(page).getByRole('link', { name: new RegExp(`^${name}`) }).click();
      await expectPage(page, PATHS[name]);
    }
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('link', { name: 'Sign in' }).first()).toBeVisible();
  });
}

test('a student message reaches the guider in real time', async ({ browser }) => {
  const guiderContext = await browser.newContext();
  const studentContext = await browser.newContext();
  const guider = await guiderContext.newPage();
  const student = await studentContext.newPage();
  for (const p of [guider, student]) p.on('pageerror', (err) => errors.push(err.message));

  await signIn(guider, 'Guider');
  await guider.getByRole('link', { name: /Aarav Sharma/ }).click();
  await expect(guider.getByRole('heading', { name: 'Aarav Sharma' })).toBeVisible();

  await signIn(student, 'Student');
  await expect(student).toHaveURL(/\/$/);
  await student.goto('/messages');
  await student.getByRole('link', { name: /Priya Verma/ }).click();
  const text = `Smoke test ${Date.now()}`;
  await student.getByLabel('Write a message').fill(text);
  await student.getByRole('button', { name: 'Send' }).click();
  const chat = (p) => p.getByRole('list', { name: 'Messages' });
  await expect(chat(student).getByText(text)).toBeVisible();

  // No reload: the guider's open conversation receives it over Socket.IO.
  await expect(chat(guider).getByText(text)).toBeVisible();
  await guiderContext.close();
  await studentContext.close();
});

test('the public Supabase key cannot read app tables directly', async ({ request }) => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  test.skip(!url || !key, 'needs the local Supabase URL and public key');
  for (const table of ['users', 'messages', 'mentor_profiles']) {
    const res = await request.get(`${url}/rest/v1/${table}?select=*`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    const body = await res.json();
    // Either PostgREST refuses outright (grants revoked) or row-level security returns nothing.
    expect(res.status() >= 400 || (Array.isArray(body) && body.length === 0), `${table}: ${res.status()} ${JSON.stringify(body).slice(0, 120)}`).toBe(true);
  }
});
