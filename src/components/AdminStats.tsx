/**
 * Usage numbers for administrators (the account service's GET /admin/stats; see accounts/src/stats.ts).
 * Totals only: nothing here names or identifies anyone.
 */
import { useEffect, useState } from 'react';
import { api, AccountError } from '../lib/account';

interface Counted {
  items: number;
  people: number;
  bytes?: number;
}

interface Day {
  day: string;
  active: number;
  signins: number;
  signups: number;
  deleted: number;
}

export interface Stats {
  today: string;
  accounts: { confirmed: number; waiting: number; withPasskey: number; savedSomething: number; signedInNow: number };
  activity: {
    since: string | null;
    tracked: number;
    today: number;
    week: number;
    month: number;
    returning: number;
    avgDays: number | null;
    daysUsed: Record<string, number>;
  };
  totals: { since: string | null; signins: number; signups: number; deleted: number };
  content: { notes: { kind: string; items: number; people: number }[]; bookmarks: Counted; notebooks: Counted; sharedLessons: Counted; pictures: Counted };
  daily: Day[];
  signupDays: { day: string; n: number }[];
}

const KIND: Record<string, string> = {
  verse: 'Verse notes',
  page: 'Notebook pages',
  journey: 'Own journeys',
  list: 'Own lists',
  lesson: 'Class lessons',
};

const fmt = (n: number) => n.toLocaleString();
const pct = (n: number, of: number) => (of > 0 ? `${Math.round((n / of) * 100)}%` : '–');

function dayLabel(day: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  return new Date(day + 'T00:00:00Z').toLocaleDateString(undefined, { ...opts, timeZone: 'UTC' });
}

function addDays(day: string, n: number) {
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** the Monday of a date's week */
function weekOf(day: string) {
  const d = new Date(day + 'T00:00:00Z');
  return addDays(day, -((d.getUTCDay() + 6) % 7));
}

export default function AdminStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    setError(null);
    try {
      setStats(await api<Stats>('/admin/stats'));
    } catch (e) {
      setError(e instanceof AccountError || e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (!stats) return <p className={error ? 'acct-error' : 'muted small'}>{error ?? 'Loading…'}</p>;

  const { accounts: a, activity: act, totals, content } = stats;

  // the last 90 days, with days nobody was active shown as 0
  const byDay = new Map(stats.daily.map((d) => [d.day, d]));
  const days: { label: string; value: number; key: string }[] = [];
  const firstTracked = act.since ?? totals.since;
  for (let i = 89; i >= 0; i--) {
    const day = addDays(stats.today, -i);
    if (firstTracked && day < firstTracked) continue;
    days.push({ key: day, label: dayLabel(day), value: byDay.get(day)?.active ?? 0 });
  }

  // confirmed sign-ups per week (accounts that still exist), last 26 weeks
  const weeks = new Map<string, number>();
  for (const s of stats.signupDays) weeks.set(weekOf(s.day), (weeks.get(weekOf(s.day)) ?? 0) + s.n);
  const thisWeek = weekOf(stats.today);
  const firstWeek = stats.signupDays.length ? weekOf(stats.signupDays[0].day) : thisWeek;
  const signupWeeks: { label: string; value: number; key: string }[] = [];
  for (let i = 25; i >= 0; i--) {
    const w = addDays(thisWeek, -7 * i);
    if (w < firstWeek) continue;
    signupWeeks.push({ key: w, label: `Week of ${dayLabel(w)}`, value: weeks.get(w) ?? 0 });
  }

  const contentRows: { label: string; items: number; people: number; extra?: string }[] = [
    ...content.notes.map((n) => ({ label: KIND[n.kind] ?? n.kind, items: n.items, people: n.people })),
    { label: 'Saved verses', ...content.bookmarks },
    { label: 'Notebooks and folders', ...content.notebooks },
    { label: 'Shared lesson links', ...content.sharedLessons },
    {
      label: 'Pictures',
      ...content.pictures,
      extra: content.pictures.bytes ? `${(content.pictures.bytes / 1048576).toFixed(1)} MB` : undefined,
    },
  ];

  const usedMax = Math.max(1, ...Object.values(act.daysUsed));

  return (
    <div className="stats">
      <div className="stats-tiles">
        <Tile label="Accounts" value={fmt(a.confirmed)} note={a.waiting ? `${fmt(a.waiting)} waiting to confirm` : 'confirmed'} />
        <Tile label="Active today" value={fmt(act.today)} note="signed in, UTC day" />
        <Tile label="Last 7 days" value={fmt(act.week)} note={`${pct(act.week, a.confirmed)} of accounts`} />
        <Tile label="Last 30 days" value={fmt(act.month)} note={`${pct(act.month, a.confirmed)} of accounts`} />
        <Tile label="Came back" value={fmt(act.returning)} note={`used on 2+ days (${pct(act.returning, act.tracked)})`} />
        <Tile label="Days used" value={act.avgDays === null ? '–' : String(act.avgDays)} note="average per account" />
      </div>

      <p className="small muted">
        {firstTracked
          ? `Activity counted since ${dayLabel(firstTracked, { month: 'short', day: 'numeric', year: 'numeric' })}. `
          : 'No activity counted yet. '}
        Counts are of signed-in people only; readers without an account aren't counted here.
      </p>

      <h4 className="stats-h">People active each day</h4>
      <Bars data={days} unit={['active', 'active']} empty="No activity counted yet." />

      <h4 className="stats-h">New accounts each week</h4>
      <Bars data={signupWeeks} unit={['new account', 'new accounts']} empty="No accounts yet." />
      <p className="small muted">Confirmed accounts that still exist, by the week they were made.</p>

      <h4 className="stats-h">How many days each account was used</h4>
      <div className="stats-hbars" role="list">
        {Object.entries(act.daysUsed).map(([k, n]) => (
          <div className="stats-hbar" role="listitem" key={k}>
            <span className="stats-hbar-label">{k === '1' ? '1 day' : `${k} days`}</span>
            <span className="stats-hbar-track">
              <span className="stats-hbar-fill" style={{ width: `${(n / usedMax) * 100}%` }} />
            </span>
            <span className="stats-hbar-n">{fmt(n)}</span>
          </div>
        ))}
      </div>

      <h4 className="stats-h">What people save</h4>
      <table className="stats-table">
        <thead>
          <tr>
            <th scope="col">Kind</th>
            <th scope="col">Items</th>
            <th scope="col">People</th>
          </tr>
        </thead>
        <tbody>
          {contentRows.map((r) => (
            <tr key={r.label}>
              <th scope="row">
                {r.label}
                {r.extra && <span className="muted"> · {r.extra}</span>}
              </th>
              <td>{fmt(Number(r.items))}</td>
              <td>{fmt(Number(r.people))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h4 className="stats-h">Other</h4>
      <ul className="stats-list small">
        <li>{fmt(a.savedSomething)} accounts have saved something ({pct(a.savedSomething, a.confirmed)})</li>
        <li>{fmt(a.withPasskey)} accounts use a passkey</li>
        <li>{fmt(a.signedInNow)} accounts are signed in on at least one device</li>
        {totals.since && (
          <li>
            Since {dayLabel(totals.since, { month: 'short', day: 'numeric', year: 'numeric' })}: {fmt(totals.signins)} sign-ins,{' '}
            {fmt(totals.signups)} accounts confirmed, {fmt(totals.deleted)} deleted
          </li>
        )}
      </ul>

      {error && <p className="acct-error">{error}</p>}
      <div className="acct-actions">
        <button className="btn" onClick={load} disabled={busy}>
          {busy ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="stats-tile">
      <div className="stats-tile-label">{label}</div>
      <div className="stats-tile-value">{value}</div>
      <div className="stats-tile-note">{note}</div>
    </div>
  );
}

/** A one-series bar chart: hover or focus a bar for its value; "Show as a table" for the numbers. */
function Bars({ data, unit, empty }: { data: { key: string; label: string; value: number }[]; unit: [string, string]; empty: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  if (!data.length || data.every((d) => d.value === 0)) return <p className="muted small">{empty}</p>;

  const W = 600;
  const H = 120;
  const top = 4;
  const bottom = 1;
  const max = Math.max(...data.map((d) => d.value));
  const step = W / data.length;
  const gap = Math.min(2, step * 0.25);
  const barW = Math.max(1, step - gap);
  const y = (v: number) => H - bottom - (v / max) * (H - top - bottom);
  const shown = hover ?? data.length - 1;
  const cur = data[shown];

  return (
    <div className="stats-chart">
      <div className="stats-readout" aria-live="polite">
        <strong>{fmt(cur.value)}</strong> {cur.value === 1 ? unit[0] : unit[1]} · <span className="muted">{cur.label}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="stats-svg" role="img" aria-label={`${unit[1]} by ${data.length > 30 ? 'day' : 'week'}, highest ${fmt(max)}`}>
        <line x1={0} x2={W} y1={H - bottom} y2={H - bottom} className="stats-axis" />
        {data.map((d, i) => {
          const h = H - bottom - y(d.value);
          return (
            <g key={d.key} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              {/* a hit area taller and wider than the bar */}
              <rect x={i * step} y={top} width={step} height={H - top - bottom} fill="transparent" />
              {d.value > 0 && (
                <path
                  className={`stats-bar${i === shown ? ' on' : ''}`}
                  d={roundedTop(i * step + gap / 2, y(d.value), barW, h, Math.min(4, barW / 2, h))}
                />
              )}
            </g>
          );
        })}
      </svg>
      <div className="stats-ticks">
        <span>{data[0].label}</span>
        <span>highest {fmt(max)}</span>
        <span>{data[data.length - 1].label}</span>
      </div>
      <button className="link-button small" onClick={() => setTable(!table)} aria-expanded={table}>
        {table ? 'Hide the table' : 'Show as a table'}
      </button>
      {table && (
        <table className="stats-table stats-table-scroll">
          <tbody>
            {[...data].reverse().map((d) => (
              <tr key={d.key}>
                <th scope="row">{d.label}</th>
                <td>{fmt(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** a bar with rounded top corners, square on the baseline */
function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}
