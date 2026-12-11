/**
 * Pictures in lessons: uploaded by a signed-in person, kept in Cloudflare R2 (the PICTURES bucket), and shown to
 * anyone who has the picture's address (a shared lesson shows its pictures to everyone it is shared with).
 *
 * - The app shrinks each picture on the person's device first (at most 1600 pixels across, JPEG), which also drops
 *   the hidden details a camera adds, such as where the photo was taken. This service only checks that what
 *   arrives is a JPEG, PNG or WebP picture of a sensible size.
 * - Each picture has a random 22-character name, so it can't be guessed. The `pictures` table says whose it is.
 * - Limits: 3 MB a picture, 300 pictures and 150 MB a person, 60 uploads an hour.
 * - Deleting an account deletes its pictures. Admins (ADMIN_USERNAMES) can take any picture down.
 * - Removing a picture from a lesson doesn't delete it: a copy of the lesson may still show it.
 */
import { randomToken } from './crypto';
import { HttpError, isAdmin, limit, now, requireUser, str, type Ctx, type Route } from './worker';

export const PICTURE_MAX_BYTES = 3 * 1024 * 1024;
const MAX_PICTURES = 300;
const MAX_TOTAL_BYTES = 150 * 1024 * 1024;
export const PICTURE_ID_RE = /^[A-Za-z0-9_-]{22}$/;

const TYPES: Record<string, (b: Uint8Array) => boolean> = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  'image/webp': (b) =>
    String.fromCharCode(b[0], b[1], b[2], b[3]) === 'RIFF' && String.fromCharCode(b[8], b[9], b[10], b[11]) === 'WEBP',
};

function bucket(ctx: Ctx): R2Bucket {
  if (!ctx.env.PICTURES) throw new HttpError(503, 'Picture uploads aren’t set up yet. You can use a picture’s web address instead.', 'no-pictures');
  return ctx.env.PICTURES;
}

/** `POST /pictures`: the picture itself is the request body (not JSON). Answers `{ id }`. */
export async function uploadPicture(ctx: Ctx): Promise<{ id: string }> {
  const store = bucket(ctx);
  const s = await requireUser(ctx);
  const type = (ctx.req.headers.get('Content-Type') ?? '').split(';')[0].trim().toLowerCase();
  if (!TYPES[type]) throw new HttpError(415, 'Choose a JPEG, PNG or WebP picture.');
  const declared = Number(ctx.req.headers.get('Content-Length') ?? 0);
  if (declared > PICTURE_MAX_BYTES) throw new HttpError(413, 'That picture is too large (3 MB at most).');
  const bytes = new Uint8Array(await ctx.req.arrayBuffer());
  if (bytes.length > PICTURE_MAX_BYTES) throw new HttpError(413, 'That picture is too large (3 MB at most).');
  if (bytes.length < 64 || !TYPES[type](bytes)) throw new HttpError(415, 'That file isn’t a picture the app can show.');
  await limit(ctx, 'picture', s.user.id, 60, 3600);

  const db = ctx.env.DB;
  const used = await db
    .prepare('SELECT COUNT(*) AS n, COALESCE(SUM(size), 0) AS total FROM pictures WHERE user_id = ?')
    .bind(s.user.id)
    .first<{ n: number; total: number }>();
  if ((used?.n ?? 0) >= MAX_PICTURES) throw new HttpError(409, `You have ${MAX_PICTURES} pictures, the most an account can keep.`, 'full');
  if ((used?.total ?? 0) + bytes.length > MAX_TOTAL_BYTES) throw new HttpError(409, 'Your pictures have used all the space an account has (150 MB).', 'full');

  const id = randomToken(16).slice(0, 22);
  await store.put(id, bytes, { httpMetadata: { contentType: type } });
  await db
    .prepare('INSERT INTO pictures (id, user_id, size, type, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
    .bind(id, s.user.id, bytes.length, type, now())
    .run();
  return { id };
}

/** `GET /pictures/<id>`: the picture, for anyone with its address (it is shown in plain <img> tags, so no Origin). */
export async function servePicture(env: Ctx['env'], id: string): Promise<Response> {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'Referrer-Policy': 'no-referrer',
  };
  const missing = () => new Response('Not found.', { status: 404, headers: { ...headers, 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' } });
  if (!PICTURE_ID_RE.test(id) || !env.PICTURES) return missing();
  const obj = await env.PICTURES.get(id);
  if (!obj) return missing();
  const type = obj.httpMetadata?.contentType ?? '';
  if (!TYPES[type]) return missing();
  return new Response(obj.body, {
    headers: {
      ...headers,
      'Content-Type': type,
      // a picture never changes under its name; a picture taken down stops showing as caches expire (a day)
      'Cache-Control': 'public, max-age=86400',
    },
  });
}

/** An account's pictures; none if the pictures table hasn't been made yet (so nothing else breaks before then). */
export async function picturesOf(ctx: Ctx, userId: string): Promise<{ id: string; size: number; created_at: number }[]> {
  try {
    const rows = await ctx.env.DB.prepare('SELECT id, size, created_at FROM pictures WHERE user_id = ? ORDER BY created_at')
      .bind(userId)
      .all<{ id: string; size: number; created_at: number }>();
    return rows.results;
  } catch (e) {
    if (e instanceof Error && /no such table/i.test(e.message)) return [];
    throw e;
  }
}

/** Erases every picture of an account (when the account is deleted). */
export async function deleteAllPictures(ctx: Ctx, userId: string) {
  const ids = (await picturesOf(ctx, userId)).map((r) => r.id);
  if (!ids.length) return;
  if (ctx.env.PICTURES) for (let i = 0; i < ids.length; i += 1000) await ctx.env.PICTURES.delete(ids.slice(i, i + 1000));
  await ctx.env.DB.prepare('DELETE FROM pictures WHERE user_id = ?').bind(userId).run();
}

export const PICTURE_ROUTES: Record<string, Route> = {
  /** Your pictures (for "Download my data" and to see the space used). */
  'GET /pictures': async (ctx) => {
    const s = await requireUser(ctx);
    return { pictures: (await picturesOf(ctx, s.user.id)).map((r) => ({ id: r.id, size: r.size, createdAt: r.created_at })) };
  },

  /** Delete one of your pictures; an admin may take down anyone's (after a report). */
  'POST /pictures/delete': async (ctx, body) => {
    const s = await requireUser(ctx);
    const id = str(body, 'id', 40);
    if (!PICTURE_ID_RE.test(id)) throw new HttpError(400, 'Invalid picture.');
    const row = await ctx.env.DB.prepare('SELECT user_id FROM pictures WHERE id = ?').bind(id).first<{ user_id: string }>();
    if (!row) throw new HttpError(404, 'That picture is already gone.');
    if (row.user_id !== s.user.id && !isAdmin(ctx, s.user.username)) throw new HttpError(403, 'That isn’t your picture.');
    await bucket(ctx).delete(id);
    await ctx.env.DB.prepare('DELETE FROM pictures WHERE id = ?').bind(id).run();
    return { ok: true };
  },
};
