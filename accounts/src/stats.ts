/**
 * Usage numbers for administrators (ADMIN_USERNAMES): counts only, never who did what.
 *
 * What is kept, and why it stays private:
 * - activity: one row per account: the first and the latest day (UTC, "2026-12-15") it was used while signed in,
 *   and on how many different days. No times, no pages, nothing about what was read. Deleted with the account.
 * - daily_stats: one row per day with totals only (people active, sign-ins, confirmed sign-ups, accounts deleted).
 *
 * Recording never gets in the way: it runs in the background and quietly does nothing if the tables aren't there
 * yet (before the owner runs the new schema.sql).
 */
import { HttpError, isAdmin, now, requireUser, type Ctx, type Route } from './worker';

const DAY = 86400;
type Counter = 'active' | 'signins' | 'signups' | 'deleted';

export const dayOf = (t: number) => new Date(t * 1000).toISOString().slice(0, 10);

// accounts already counted today by this copy of the service, so most requests write nothing
const seen = new Map<string, string>();

async function bump(db: D1Database, day: string, what: Counter) {
  await db
    .prepare(`INSERT INTO daily_stats (day, ${what}) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET ${what} = ${what} + 1`)
    .bind(day)
    .run();
}

async function markActive(db: D1Database, userId: string, day: string) {
  const r = await db
    .prepare(
      `INSERT INTO activity (user_id, first_day, last_day, days) VALUES (?1, ?2, ?2, 1)
       ON CONFLICT(user_id) DO UPDATE SET last_day = ?2, days = activity.days + 1 WHERE activity.last_day < ?2`,
    )
    .bind(userId, day)
    .run();
  if (r.meta.changes > 0) await bump(db, day, 'active');
}

function background(ctx: Ctx, work: () => Promise<unknown>) {
  ctx.exec.waitUntil(work().catch(() => {}));
}

/** Someone signed in used the app (called on every signed-in request; writes at most once a day per account). */
export function noteActive(ctx: Ctx, userId: string) {
  const day = dayOf(now());
  if (seen.get(userId) === day) return;
  if (seen.size > 5000) seen.clear();
  seen.set(userId, day);
  background(ctx, () => markActive(ctx.env.DB, userId, day));
}

/** Add one to today's total. */
export function count(ctx: Ctx, what: Exclude<Counter, 'active'>) {
  background(ctx, () => bump(ctx.env.DB, dayOf(now()), what));
}

export async function forgetActivity(ctx: Ctx, userId: string) {
  seen.delete(userId);
  await ctx.env.DB.prepare('DELETE FROM activity WHERE user_id = ?').bind(userId).run().catch(() => {});
}

type Row = Record<string, number | string | null>;

export const STATS_ROUTES: Record<string, Route> = {
  'GET /admin/stats': async (ctx) => {
    const s = await requireUser(ctx);
    if (!isAdmin(ctx, s.user.username)) throw new HttpError(403, 'Only administrators can do this.');
    const t = now();
    const today = dayOf(t);
    const db = ctx.env.DB;
    const q = (sql: string, ...args: unknown[]) => db.prepare(sql).bind(...args);
    let r: D1Result<Row>[];
    try {
      r = await db.batch<Row>([
        q('SELECT COUNT(*) AS all_rows, COALESCE(SUM(verified), 0) AS verified FROM users'),
        q('SELECT COUNT(DISTINCT user_id) AS n FROM passkeys'),
        q(
          `SELECT COUNT(*) AS tracked, COALESCE(SUM(last_day = ?1), 0) AS today, COALESCE(SUM(last_day >= ?2), 0) AS week,
             COALESCE(SUM(last_day >= ?3), 0) AS month, COALESCE(SUM(days >= 2), 0) AS came_back, AVG(days) AS avg_days,
             COALESCE(SUM(days = 1), 0) AS d1, COALESCE(SUM(days BETWEEN 2 AND 4), 0) AS d2,
             COALESCE(SUM(days BETWEEN 5 AND 9), 0) AS d5, COALESCE(SUM(days >= 10), 0) AS d10, MIN(first_day) AS since
           FROM activity`,
          today,
          dayOf(t - 6 * DAY),
          dayOf(t - 29 * DAY),
        ),
        q('SELECT kind, COUNT(*) AS items, COUNT(DISTINCT user_id) AS people FROM notes GROUP BY kind ORDER BY items DESC'),
        q('SELECT COUNT(*) AS items, COUNT(DISTINCT user_id) AS people FROM bookmarks'),
        q('SELECT COUNT(*) AS items, COUNT(DISTINCT user_id) AS people FROM notebooks'),
        q('SELECT COUNT(*) AS items, COUNT(DISTINCT user_id) AS people FROM shares'),
        q('SELECT COUNT(*) AS items, COUNT(DISTINCT user_id) AS people, COALESCE(SUM(size), 0) AS bytes FROM pictures'),
        q(
          `SELECT COUNT(*) AS n FROM (SELECT user_id FROM notes UNION SELECT user_id FROM bookmarks
             UNION SELECT user_id FROM notebooks)`,
        ),
        q('SELECT COUNT(DISTINCT user_id) AS n FROM sessions WHERE expires_at > ?', t),
        q('SELECT day, active, signins, signups, deleted FROM daily_stats WHERE day >= ? ORDER BY day', dayOf(t - 89 * DAY)),
        q(
          `SELECT COALESCE(SUM(signins), 0) AS signins, COALESCE(SUM(signups), 0) AS signups,
             COALESCE(SUM(deleted), 0) AS deleted, MIN(day) AS since FROM daily_stats`,
        ),
        q("SELECT date(created_at, 'unixepoch') AS day, COUNT(*) AS n FROM users WHERE verified = 1 GROUP BY day ORDER BY day"),
      ]);
    } catch (e) {
      console.error('stats error', e instanceof Error ? e.message : String(e));
      throw new HttpError(503, 'The stats tables are missing. Run the latest accounts/schema.sql in the D1 Console.', 'schema');
    }
    const one = (i: number) => r[i].results[0] ?? {};
    const users = one(0);
    const activity = one(2);
    const totals = one(11);
    return {
      today,
      accounts: {
        confirmed: Number(users.verified),
        waiting: Number(users.all_rows) - Number(users.verified),
        withPasskey: Number(one(1).n),
        savedSomething: Number(one(8).n),
        signedInNow: Number(one(9).n),
      },
      activity: {
        since: activity.since ?? totals.since ?? null,
        tracked: Number(activity.tracked),
        today: Number(activity.today),
        week: Number(activity.week),
        month: Number(activity.month),
        returning: Number(activity.came_back),
        avgDays: activity.avg_days === null ? null : Math.round(Number(activity.avg_days) * 10) / 10,
        daysUsed: { '1': Number(activity.d1), '2–4': Number(activity.d2), '5–9': Number(activity.d5), '10+': Number(activity.d10) },
      },
      totals: {
        since: totals.since ?? null,
        signins: Number(totals.signins),
        signups: Number(totals.signups),
        deleted: Number(totals.deleted),
      },
      content: {
        notes: r[3].results.map((x) => ({ kind: String(x.kind), items: Number(x.items), people: Number(x.people) })),
        bookmarks: one(4),
        notebooks: one(5),
        sharedLessons: one(6),
        pictures: one(7),
      },
      daily: r[10].results,
      signupDays: r[12].results,
    };
  },
};
