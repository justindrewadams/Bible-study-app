/* Ancient Pathfinder accounts: database tables (Cloudflare D1).
   Paste this whole file into the database's Console in the Cloudflare dashboard once. It is safe to run again.
   Not stored, on purpose: readable email addresses (only encrypted copies and a one-way fingerprint),
   passwords (only a one-way check value), internet addresses, Bible wording.
   Columns: users.email_enc = email, encrypted (AES-GCM); users.email_hash = keyed one-way fingerprint;
   users.pw = one-way password check value; sessions.id_hash = SHA-256 of the sign-in cookie;
   tokens.token_hash = SHA-256 of an emailed link's code (kind: verify, reset, email);
   passkeys.public_key = public half only; bookmarks.ref = a reference such as "John.3.16";
   rate.key = keyed fingerprint of an action and address/account, expiring within a day;
   notebooks.data = notebook or folder name, encrypted (a folder has a parent_id: its notebook);
   notes.data = a verse note, notebook page, your own journey or list, or a class lesson, encrypted;
   shares.id = the random code in a shared lesson's link (the lesson itself stays encrypted in notes);
   activity and daily_stats = usage counts for the administrators' Stats panel (no times, pages or wording). */

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT,
  email_enc TEXT NOT NULL,
  email_hash TEXT NOT NULL UNIQUE,
  verified INTEGER NOT NULL DEFAULT 0,
  pw TEXT NOT NULL,
  prefs TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  data TEXT,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS tokens_user ON tokens(user_id);

CREATE TABLE IF NOT EXISTS passkeys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL DEFAULT 0,
  transports TEXT,
  name TEXT,
  created_at INTEGER NOT NULL,
  last_used INTEGER
);
CREATE INDEX IF NOT EXISTS passkeys_user ON passkeys(user_id);

CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  kind TEXT NOT NULL,
  challenge TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS bookmarks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ref TEXT NOT NULL,
  label TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE (user_id, ref)
);

CREATE TABLE IF NOT EXISTS rate (
  key TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS notebooks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id TEXT,
  data TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS notebooks_user ON notebooks(user_id);

CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  notebook_id TEXT,
  data TEXT NOT NULL,
  size INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS notes_user ON notes(user_id, id);

CREATE TABLE IF NOT EXISTS shares (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note_id TEXT NOT NULL,
  show_name INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS shares_user ON shares(user_id);
CREATE INDEX IF NOT EXISTS shares_note ON shares(note_id);

/* pictures in lessons (the picture itself is in the R2 bucket bound as PICTURES, under the same id) */
CREATE TABLE IF NOT EXISTS pictures (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  size INTEGER NOT NULL,
  type TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS pictures_user ON pictures(user_id);

/* usage numbers for administrators (counts only; see accounts/src/stats.ts)
   activity: per account, the first and latest day (UTC date) it was used signed in, and on how many days;
   no times or pages. Deleted with the account. */
CREATE TABLE IF NOT EXISTS activity (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  first_day TEXT NOT NULL,
  last_day TEXT NOT NULL,
  days INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS activity_last ON activity(last_day);

/* daily_stats: one row per day, totals only */
CREATE TABLE IF NOT EXISTS daily_stats (
  day TEXT PRIMARY KEY,
  active INTEGER NOT NULL DEFAULT 0,
  signins INTEGER NOT NULL DEFAULT 0,
  signups INTEGER NOT NULL DEFAULT 0,
  deleted INTEGER NOT NULL DEFAULT 0
);
