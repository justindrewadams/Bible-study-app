/**
 * Verse marks: highlights and underlines in colours, on whole verses or on some of a verse's words. Words are kept as
 * positions ("words 3 to 7, in the ESV"), because each translation words a verse differently.
 *
 * Kept in the `notes` table as kind "marks", one row per book, encrypted like notes (so no new table is needed,
 * and deleting the account deletes them). Only references, word positions and colour names are kept, never any
 * Bible wording.
 * The app sends just the verses that changed; they are merged into the book's row here, so marks made on two
 * devices at once are both kept. These rows never appear in GET /notes.
 */
import { decryptText, encryptText } from './crypto';
import { HttpError, limit, now, requireUser, type Ctx, type Route } from './worker';

const REF_RE = /^([1-3]?[A-Z][A-Za-z]{1,5})\.(\d{1,3}\.\d{1,3})$/;
const COLOR_RE = /^[a-z]{2,12}$/;
const MAX_AT_ONCE = 200;
const MAX_BOOKS = 66;
const MAX_IN_BOOK = 2600; // Psalms has 2,461 verses

/** some words of a verse, by position (a to b, counted from 0) in one translation: k = highlight or underline, c = colour */
interface Part {
  t: string;
  k: 'h' | 'u';
  c: string;
  a: number;
  b: number;
}
/** h, u: the whole verse's highlight and underline colours */
interface Mark {
  h?: string;
  u?: string;
  p?: Part[];
}
/** "8.28" -> its marks */
type Book = Record<string, Mark>;

const TRANSLATION_RE = /^[A-Za-z0-9_-]{2,20}$/;
const MAX_PARTS = 60;
const wordAt = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 500;

function readParts(raw: unknown): Part[] {
  if (raw == null) return [];
  if (!Array.isArray(raw) || raw.length > MAX_PARTS) throw new HttpError(400, 'Too many marks on one verse.');
  return raw.map((x) => {
    const r = (typeof x === 'object' && x ? x : {}) as Record<string, unknown>;
    const { t, k, c, a, b } = r;
    if (typeof t !== 'string' || !TRANSLATION_RE.test(t) || (k !== 'h' && k !== 'u') || typeof c !== 'string' || !COLOR_RE.test(c) || !wordAt(a) || !wordAt(b) || a > b)
      throw new HttpError(400, 'Invalid marks.');
    return { t, k, c, a, b };
  });
}

const rowId = (userId: string, book: string) => `marks-${userId}-${book}`;

async function open(ctx: Ctx, data: string): Promise<{ book: string; marks: Book }> {
  return JSON.parse(await decryptText(ctx.keys.notesEnc, data)) as { book: string; marks: Book };
}

/** every marked verse: "Rom.8.28" -> its colours */
export async function marksOf(ctx: Ctx, userId: string): Promise<Record<string, Mark>> {
  const r = await ctx.env.DB.prepare("SELECT data FROM notes WHERE user_id = ? AND kind = 'marks'").bind(userId).all<{ data: string }>();
  const out: Record<string, Mark> = {};
  for (const { book, marks } of await Promise.all(r.results.map((x) => open(ctx, x.data))))
    for (const [v, m] of Object.entries(marks)) out[`${book}.${v}`] = m;
  return out;
}

export const MARK_ROUTES: Record<string, Route> = {
  'GET /marks': async (ctx) => {
    const s = await requireUser(ctx);
    return { marks: await marksOf(ctx, s.user.id) };
  },

  /** Set verses' marks: { marks: [{ ref: "Rom.8.28", h: "yellow" | null, u: "red" | null, p: [parts] }] }. */
  'POST /marks': async (ctx, body) => {
    const s = await requireUser(ctx);
    await limit(ctx, 'marks', s.user.id, 1200, 3600);
    const list = Array.isArray(body.marks) ? (body.marks as unknown[]) : [];
    if (!list.length || list.length > MAX_AT_ONCE) throw new HttpError(400, 'Invalid marks.');
    const books = new Map<string, Book>();
    for (const raw of list) {
      const r = (typeof raw === 'object' && raw ? raw : {}) as Record<string, unknown>;
      const m = typeof r.ref === 'string' ? REF_RE.exec(r.ref) : null;
      if (!m) throw new HttpError(400, 'Invalid verse.');
      const mark: Mark = {};
      for (const k of ['h', 'u'] as const) {
        const c = r[k];
        if (c == null) continue;
        if (typeof c !== 'string' || !COLOR_RE.test(c)) throw new HttpError(400, 'Invalid colour.');
        mark[k] = c;
      }
      const parts = readParts(r.p);
      if (parts.length) mark.p = parts;
      if (!books.has(m[1])) books.set(m[1], {});
      books.get(m[1])![m[2]] = mark;
    }
    for (const [book, changes] of books) await merge(ctx, s.user.id, book, changes);
    return { ok: true };
  },
};

async function merge(ctx: Ctx, userId: string, book: string, changes: Book) {
  const db = ctx.env.DB;
  const id = rowId(userId, book);
  // another device may save the same book in between: then read it again and merge into that
  for (let attempt = 0; attempt < 6; attempt++) {
    const cur = await db.prepare('SELECT data, version FROM notes WHERE id = ? AND user_id = ?').bind(id, userId).first<{ data: string; version: number }>();
    const marks: Book = cur ? (await open(ctx, cur.data)).marks : {};
    for (const [v, m] of Object.entries(changes)) {
      if (m.h || m.u || m.p) marks[v] = m;
      else delete marks[v];
    }
    const left = Object.keys(marks).length;
    if (left > MAX_IN_BOOK) throw new HttpError(400, 'Too many marked verses in this book.');
    if (!left && !cur) return;
    const t = now();
    const data = await encryptText(ctx.keys.notesEnc, JSON.stringify({ book, marks }));
    if (!cur) {
      const n = await db.prepare("SELECT COUNT(*) AS n FROM notes WHERE user_id = ? AND kind = 'marks'").bind(userId).first<{ n: number }>();
      if ((n?.n ?? 0) >= MAX_BOOKS) throw new HttpError(400, 'Invalid verse.');
    }
    const r = cur
      ? await db
          .prepare('UPDATE notes SET data = ?, size = ?, version = version + 1, updated_at = ? WHERE id = ? AND user_id = ? AND version = ?')
          .bind(data, data.length, t, id, userId, cur.version)
          .run()
      : await db
          .prepare(
            "INSERT OR IGNORE INTO notes (id, user_id, kind, notebook_id, data, size, version, created_at, updated_at) VALUES (?, ?, 'marks', NULL, ?, ?, 1, ?, ?)",
          )
          .bind(id, userId, data, data.length, t, t)
          .run();
    if (r.meta.changes) return;
  }
  throw new HttpError(409, 'Your marks were busy saving on another device. Please try again.', 'busy');
}
