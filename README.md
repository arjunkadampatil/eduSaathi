# eduSaathi

[![CI](https://github.com/arjunkadampatil/eduSaathi/actions/workflows/ci.yml/badge.svg)](https://github.com/arjunkadampatil/eduSaathi/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-22-339933)
![React](https://img.shields.io/badge/react-18-61DAFB)
![Postgres](https://img.shields.io/badge/postgres-Supabase-3ECF8E)
![Gemini](https://img.shields.io/badge/Gemini-summaries-4285F4)
[![License: MIT](https://img.shields.io/badge/license-MIT-slate)](LICENSE)

**A free, bilingual (English/Hindi) platform for students from small towns: message a mentor who cleared your exam, find a tutor in your city, download every NCERT book, and follow exam and scholarship notices from official sites.**

| | Link |
|---|---|
| **Live demo** | https://edusaathi-arjunkadam.vercel.app |
| **API** | https://edusaathi-api-0zoz.onrender.com ([health check](https://edusaathi-api-0zoz.onrender.com/api/health)) |

> The API runs on Render's free tier and goes to sleep after about 15 minutes without traffic. **The first request after a pause can take 30-60 seconds** (the page may show an error or spinner once; reload). After that it is fast.

| Role | Email | Password | What to try |
|---|---|---|---|
| Student | `student@edusaathi.dev` | `Demo@1234` | Message a guider, browse books, edit your profile |
| Guider | `guider@edusaathi.dev` | `Demo@1234` | Reply in the inbox, see read receipts |
| Tutor | `tutor@edusaathi.dev` | `Demo@1234` | Tutor inbox and public profile |
| Admin | `admin@edusaathi.dev` | `Demo@1234` | Approve guiders, manage people, news and resources |

The login page has one-click buttons for each role. All people in the demo are fictional.

---

## Features

**Students**
- **Guider directory:** filter mentors by goal (Engineering, Medical, Government Jobs, Navodaya, Defence, Law…) and search by name, field or city. Profiles show school results, achievements and what they offer.
- **Tutors:** tutors and guiders who also teach, by subject and city.
- **Messages:** real-time 1:1 chat over Socket.IO, unread badges, read receipts and toasts when a message arrives on another page.
- **Books:** all 194 NCERT textbooks from Class 1 to 12 in English and Hindi (every link checked against ncert.nic.in), plus official mock tests and scholarship portals.
- **Exam updates:** announcements from the team, and notices for JEE, NEET, other NTA exams and scholarships, **copied from nta.ac.in and the National Scholarship Portal**. Title, date and link come from the official page; **Gemini only writes a short English and Hindi summary** of each real item. If Gemini is down, the items show without summaries.
- **Hindi and English** everywhere, with a Devanagari font and remembered language choice; light and dark mode.

**Guiders and tutors**
- Apply as a guider at sign-up; an admin reviews the application before the profile goes public.
- Profile photo upload with a cropper (stored in Supabase Storage). One profile edit after approval, then locked until an admin unlocks it.

**Admins**
- Approve or reject guider applications (with a reason the applicant sees), change roles, lock or unlock profiles, edit or delete people.
- Create guider and tutor accounts that can sign in immediately with a one-time password.
- Refresh exam news per category, post announcements, add resources one by one or **import a spreadsheet** (every row is validated before anything is saved).

## Screenshots

![Home page](docs/screenshots/home.webp)

| Real-time messages | Admin: approvals and stats | Guider profile |
|---|---|---|
| ![Student chatting with a guider](docs/screenshots/messages.webp) | ![Admin overview with guider applications](docs/screenshots/admin.webp) | ![Guider profile](docs/screenshots/guider-profile.webp) |

| Hindi: NCERT books | Dark mode | Phone (360px) |
|---|---|---|
| ![Books page in Hindi](docs/screenshots/books-hindi.webp) | ![Home page in dark mode](docs/screenshots/home-dark.webp) | ![Guider directory on a phone](docs/screenshots/mobile.webp) |

More: [guider directory](docs/screenshots/guiders.webp) · [exam updates](docs/screenshots/updates.webp) · [admin: people](docs/screenshots/admin-people.webp) · [profile editor (dark)](docs/screenshots/profile-dark.webp) · [chat on a phone](docs/screenshots/messages-mobile.webp)

## Architecture

```mermaid
flowchart LR
  B[Browser<br/>React + Vite on Vercel] -- "/api/* (rewrite)" --> API[Express API<br/>Render]
  B -- "WebSocket" --> API
  B -- "sign-in / sign-up only" --> AUTH[Supabase Auth]
  API -- "verify JWT (JWKS)" --> AUTH
  API -- "pg, table owner" --> DB[(Supabase Postgres<br/>RLS on, public grants revoked)]
  API -- "admin API" --> AUTH
  API -- "avatars" --> ST[Supabase Storage]
  API -- "notices (robots.txt checked)" --> SRC[nta.ac.in<br/>scholarships.gov.in]
  API -- "summaries only" --> G[Gemini Flash]
```

**How a request is trusted:** the browser signs in with Supabase Auth and sends its access token to the API. The API verifies the token locally (Supabase's JWKS, or the legacy secret for older projects), loads the app user by `auth_id`, and checks the role. The browser never queries Postgres: every table has row-level security on with no policies, and the `anon`/`authenticated` grants are revoked, so the public Supabase key reads nothing.

```mermaid
sequenceDiagram
  participant S as Student
  participant A as API
  participant D as Postgres
  participant G as Guider
  S->>A: POST /api/messages (Bearer token)
  A->>A: verify token, check receiver is an approved guider/tutor
  A->>D: INSERT message
  A-->>S: 201 + Socket.IO "message:new"
  A-->>G: Socket.IO "message:new" (room user:<id>)
  G->>A: PUT /api/messages/:peer/read
  A-->>S: Socket.IO "message:read" (✓✓)
```

**Exam news:** when someone opens a category whose cache is older than `NEWS_TTL_HOURS` (12 by default), the API serves the cached items immediately and re-reads the official page in the background after checking its `robots.txt`. Titles, dates and links are stored exactly as the page gives them (NTA notices carry their upload date in the file name; the scholarship portal gives no dates, so none is shown). Gemini then writes a one-sentence English and Hindi summary for new items only, and a summary is discarded if it contains a number the headline does not. A failed fetch or a changed page layout keeps the previous items, and concurrent requests share one fetch. Government sites that block automated clients (PIB, education.gov.in) are not used.

## Tech stack

| Layer | Choices |
|---|---|
| Web app | React 18, Vite 6, React Router 6, TanStack Query 5, Tailwind CSS 4, i18next, lucide-react, react-easy-crop, SheetJS (lazy-loaded) |
| API | Node 22, Express 5, zod, pg, jose, Socket.IO, multer, helmet, express-rate-limit |
| Data and auth | Supabase Postgres, Auth and Storage |
| AI | Gemini Flash for summaries only (REST, no search tool) |
| Tests | Jest + Supertest on real Postgres (embedded locally), Vitest + Testing Library, Playwright |
| Deploy | Vercel (web), Render (API), GitHub Actions |

## Project structure

```
backend/
  src/
    config/env.js          validated environment
    db/                    pool, migration runner, migrations/*.sql
    middleware/            auth (token verification, roles), errors, validation, rate limits
    routes/                me, mentors (guiders + tutors), resources, notifications, messages, admin
    services/              news (official sources + Gemini summaries, cache), realtime (Socket.IO), supabaseAdmin
    seed/                  demo data, verified NCERT catalogue (ncert.json)
  tests/                   71 API tests
frontend/
  src/
    pages/                 Home, Directory, MentorProfile, Resources, Updates, Auth, Profile, Messages, admin/*
    components/            Layout, ui kit, MentorCard, MentorFields, PhotoUpload
    context/ lib/ locales/ en.json + hi.json
  e2e/                     Playwright smoke test
render.yaml                Render blueprint (API)
frontend/vercel.json       Vercel rewrites (web)
```

## Run locally

Needs Node 22 and a Supabase project (free tier is fine).

```bash
git clone https://github.com/arjunkadampatil/eduSaathi.git
cd eduSaathi
npm install
cp backend/.env.example backend/.env           # fill in DATABASE_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
cp frontend/.env.example frontend/.env.local   # fill in VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev:api    # http://localhost:5000, migrates and (with DEMO_MODE=true) seeds on first start
npm run dev:web    # http://localhost:5173
```

In Supabase, turn off **Authentication → Providers → Email → Confirm email** if you want new sign-ups to log in straight away.

## Environment variables

**API (`backend/.env`)**

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Supabase **Session pooler** connection string (IPv4, works on Render) |
| `SUPABASE_URL` | yes | Project URL; also used to verify tokens through JWKS |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Secret key, server only: creates demo and admin-added accounts, uploads photos |
| `SUPABASE_JWT_SECRET` | legacy only | For projects still signing tokens with the HS256 secret |
| `CLIENT_URL`, `CORS_ORIGINS` | yes | Web app origin(s) for CORS and Socket.IO |
| `GEMINI_API_KEY` | optional | Adds English and Hindi summaries; without it the notices show without them |
| `GEMINI_MODEL`, `NEWS_TTL_HOURS`, `NEWS_FETCH_ENABLED` | optional | Default `gemini-flash-latest`, 12 hours, `true` |
| `DEMO_MODE` | optional | Seeds an empty database, keeps the four demo accounts working |

**Web app (`frontend/.env.local`)**

| Variable | Purpose |
|---|---|
| `VITE_SUPABASE_URL` | Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable (or legacy anon) key. Public by design; it can't read any table |
| `VITE_SOCKET_URL` | Production only: the Render API URL (WebSockets can't go through Vercel's rewrite) |

## API

All routes are under `/api`. Send `Authorization: Bearer <Supabase access token>` where a role is listed. Errors always look like `{ "error": { "message", "code"?, "details"? } }`.

| Method | Route | Who | Purpose |
|---|---|---|---|
| GET | `/health` | public | Liveness and database check |
| GET | `/me` | signed in (any status) | Your account, profile and unread count |
| PUT | `/me` | approved | Update your profile (mentors: once, then locked) |
| POST | `/me/photo` | approved | Upload a profile photo (JPG/PNG/WebP, 2 MB) |
| GET | `/guiders`, `/tutors` | public | Directory with `search` and `category` filters |
| GET | `/guiders/categories`, `/tutors/categories` | public | Category counts for filter chips |
| GET | `/guiders/:id`, `/tutors/:id` | public | Profile; contact details only for signed-in users |
| GET | `/resources` | public | Books and links; filters `category`, `class_level`, `medium`, `search` |
| POST, DELETE | `/resources`, `/resources/bulk`, `/resources/:id` | admin | Add one, import up to 500, delete |
| GET, POST, DELETE | `/notifications` | public / admin | Announcements |
| GET | `/notifications/ai/categories`, `/notifications/ai?category=` | public | Cached official notices with summaries |
| POST | `/notifications/ai/refresh` | admin | Fetch a category now |
| GET | `/messages/conversations` | approved | Conversations with last message and unread count |
| GET, POST, PUT | `/messages/:peerId`, `/messages`, `/messages/:peerId/read` | approved | History, send, mark read |
| GET | `/admin/stats`, `/admin/users`, `/admin/users/:id` | admin | Dashboard numbers and people |
| PUT, PATCH, DELETE | `/admin/users/:id/{approve,reject,lock,role}`, `/admin/users/:id` | admin | Moderate and edit |
| POST | `/admin/mentors` | admin | Create a guider or tutor with a one-time password |

**Socket.IO:** connect with `auth: { token }`. You receive `message:new` and `message:read` for your own conversations only.

## Tests

```bash
npm test                         # API (Jest, embedded Postgres starts itself) + web (Vitest)
npm run test:e2e -w frontend     # Playwright against the production build (needs a running API and Supabase)
```

**95 tests: 71 API (90% line coverage), 17 web unit tests and 7 end-to-end tests.** CI runs all of them on every push; the end-to-end job starts a local Supabase stack (Postgres, Auth, REST) so sign-in and seeding are real.

- **Security:** forged, expired and wrong-secret tokens; sign-up metadata can't grant admin; pending and rejected accounts are blocked everywhere but `/me`; every admin route refuses students and guiders; the sender is taken from the token, never the body; **row-level security is on for every table**, and in the end-to-end run **the public Supabase key reads nothing**.
- **Messaging:** who may message whom, conversation summaries and unread counts, read receipts, Socket.IO delivery, and sockets refused without a valid token.
- **Content:** directory filters with LIKE wildcards escaped, contact details hidden from anonymous visitors, all-or-nothing spreadsheet imports, profile lock rules, photo type checks.
- **News:** parsers run against recorded copies of the NTA and scholarship pages; robots.txt rules; summaries from a recorded Gemini response, and rejected when they invent a number; Gemini failing leaves items without summaries; a fresh cache means no fetch; a stale cache refreshes in the background; a failed fetch or changed layout keeps old items.
- **Web:** demo login and redirects, pending-application message, URL-synced filters, empty and error states, and the English/Hindi catalogues having identical keys and placeholders.
- **End to end:** each demo account signs in and clicks every navbar link with zero page errors; a student's message appears in the guider's open chat without a reload.

**Lighthouse** (production build, simulated mobile, median of two runs):

| Page | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Home | 98 | 100 | 100 | 100 |
| Guiders | 99 | 100 | 100 | 100 |
| Guider profile | 97 | 100 | 100 | 100 |
| Tutors | 99 | 100 | 100 | 100 |
| Books (194 rows) | 94–97 | 100 | 100 | 100 |
| Updates | 98 | 100 | 100 | 100 |
| Sign in | 99 | 100 | 100 | 100 |

Anonymous visitors never download supabase-js or socket.io-client; both load only once someone signs in.

## Deploy

1. **Supabase:** create a project. From **Connect**, copy the **Session pooler** URI (`DATABASE_URL`). From **Project Settings → API**, copy the URL, the publishable key and the secret (service role) key.
2. **Render (API):** New → Blueprint → this repo ([`render.yaml`](render.yaml)). Fill in `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `CLIENT_URL` (the Vercel URL). On first start the API creates the tables, locks them down and loads the demo data.
3. **Vercel (web):** import the repo with **root directory `frontend`**, set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_SOCKET_URL` (the Render URL). If the Render URL differs from `edusaathi-api.onrender.com`, update it in [`frontend/vercel.json`](frontend/vercel.json).
4. **Supabase Auth:** set **Site URL** to the Vercel URL and add `<vercel-url>/reset-password` and `<vercel-url>/login` to the redirect URLs.

## Roadmap

- Push and email notifications for new messages
- Guider verification with document upload (marksheets, ID)
- Group doubt sessions and scheduled video calls
- Chapter-wise NCERT PDFs and an offline reading mode (PWA)
- Regional languages beyond Hindi (Bengali, Marathi, Odia)

## Team & credits

eduSaathi started as a group project. The original team built the idea, the first React app, the guider and tutor directories, chat, the NCERT library and the admin dashboard:

- **Ajay Kumar** ([@ajay-navodayan](https://github.com/ajay-navodayan)), repository owner
- **Nikhil Raj Soni** ([@NikhilRajSoni](https://github.com/NikhilRajSoni))
- **Rajiv Kumar** ([@rajiv-kumar-1478](https://github.com/rajiv-kumar-1478))
- **Himanshu Kumar**
- **Nikhil Yadav**

The original repository is [ajay-navodayan/eduSaathi](https://github.com/ajay-navodayan/eduSaathi); its full commit history is preserved here.

### What's new in v2 (rebuilt by Arjun Kadam)

| Area | v1 | v2 |
|---|---|---|
| Database access | Row-level security **disabled** and full grants to the public `anon` role, so anyone with the key in the frontend bundle could read every email, phone number and message, or make themselves admin | RLS on for every table, public grants revoked, browser talks only to the API (checked by a test and in the end-to-end run) |
| API auth | `/admin` had **no auth at all** (list, delete, change roles, approve); messages and profile routes trusted a `userId` in the request | Every route verifies the Supabase token and takes the user from it; role checks on all admin routes |
| Roles | Sign-up metadata chose the role (including admin) and was auto-approved; admin password hard-coded as `admin123` | Roles assigned on the server; guiders are pending until approved; no default passwords |
| Secrets | Real Supabase, Gemini and JWT keys committed in `backend/.env` | Removed from all history here; `.env.example` files document every variable |
| Profile edits | Always failed (wrote 5 columns that didn't exist) | Working, validated, with the one-edit lock rule |
| Admin-added mentors | Got a password that Supabase never checked, so couldn't sign in | Real Supabase accounts with a one-time password |
| AI news | Called a retired Gemini model, and generated dates from memory with no source | Items copied from official pages with their own dates and links, Gemini only summarises, cached in Postgres |
| NCERT links | Generated codes, most of which downloaded an HTML error page; pirated PDF links for JEE books | 194 books parsed from ncert.nic.in and verified; only official free resources |
| Chat | Clients relayed messages to any socket room | Server-side delivery to authenticated private rooms, read receipts |
| UI | Hand-written CSS, `alert()` popups, partial dark mode | Tailwind design system, loading/empty/error states, responsive to 360px, accessible, full Hindi |
| Quality | No tests, lint or CI | 95 tests, lint, GitHub Actions with a real Supabase stack |

## License

[MIT](LICENSE): © 2026 Ajay Kumar and the eduSaathi team (original), © 2026 Arjun Kadam (v2).
