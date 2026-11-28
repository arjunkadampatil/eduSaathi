-- eduSaathi v2 schema. Accounts live in Supabase Auth; users.auth_id links to auth.users.id.

CREATE TABLE users (
  id               SERIAL PRIMARY KEY,
  auth_id          UUID UNIQUE,
  name             TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  email            TEXT NOT NULL,
  role             TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'guider', 'tutor', 'admin')),
  status           TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  rejection_reason TEXT,
  photo            TEXT,
  phone            TEXT,
  bio              TEXT,
  school           TEXT,
  class_level      SMALLINT CHECK (class_level BETWEEN 1 AND 12),
  profile_locked   BOOLEAN NOT NULL DEFAULT false,
  is_demo          BOOLEAN NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));
CREATE INDEX users_role_status_idx ON users (role, status);

-- Public profile for guiders (mentors) and tutors.
CREATE TABLE mentor_profiles (
  user_id       INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  field         TEXT,
  designation   TEXT,
  city          TEXT,
  category      TEXT,
  subject       TEXT,
  experience    TEXT,
  tenth_marks   TEXT,
  tenth_board   TEXT,
  twelfth_marks TEXT,
  twelfth_board TEXT,
  achievements  TEXT,
  linkedin      TEXT,
  whatsapp      TEXT,
  mentor_type   TEXT NOT NULL DEFAULT 'mentor_only' CHECK (mentor_type IN ('mentor_only', 'tutor_mentor')),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE resources (
  id          SERIAL PRIMARY KEY,
  title       TEXT NOT NULL,
  category    TEXT NOT NULL,
  url         TEXT NOT NULL,
  description TEXT,
  subject     TEXT,
  class_level SMALLINT CHECK (class_level BETWEEN 1 AND 12),
  medium      TEXT CHECK (medium IN ('english', 'hindi')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX resources_category_class_idx ON resources (category, class_level);

-- Pinned announcements written by admins.
CREATE TABLE announcements (
  id          SERIAL PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT,
  link        TEXT,
  created_by  INTEGER REFERENCES users (id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Exam and scholarship news found by Gemini with Google Search grounding, cached per category.
CREATE TABLE news_items (
  id             SERIAL PRIMARY KEY,
  category       TEXT NOT NULL,
  title          TEXT NOT NULL,
  summary        TEXT,
  source_url     TEXT,
  source_title   TEXT,
  published_date TEXT,
  fetched_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (category, title)
);

CREATE TABLE news_fetches (
  category    TEXT PRIMARY KEY,
  fetched_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  status      TEXT NOT NULL CHECK (status IN ('ok', 'error')),
  item_count  INTEGER NOT NULL DEFAULT 0,
  error       TEXT,
  sources     JSONB NOT NULL DEFAULT '[]',
  -- Google requires showing the "Search Suggestions" chip returned with grounded answers.
  search_entry_point TEXT
);

CREATE TABLE messages (
  id          SERIAL PRIMARY KEY,
  sender_id   INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  receiver_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  content     TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 2000),
  is_read     BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (sender_id <> receiver_id)
);
CREATE INDEX messages_pair_idx ON messages (LEAST(sender_id, receiver_id), GREATEST(sender_id, receiver_id), created_at);
CREATE INDEX messages_unread_idx ON messages (receiver_id) WHERE NOT is_read;
