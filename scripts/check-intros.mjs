// Checks src/data/bookIntros.ts: all 66 books, outlines that cover each book in order with no gaps, and real verses.
// With --verses it also prints every reference beside the World English Bible's words, for reading through.
// Run: npm run check:intros
import fs from 'node:fs';
import { BOOK_INTROS } from '../src/data/bookIntros.ts';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const counts = read('../src/data/verseCounts.json');
const books = [...fs.readFileSync(new URL('../src/data/books.ts', import.meta.url), 'utf8').matchAll(/\['([1-3]?[A-Za-z]+)', '([^']+)', (\d+)\]/g)].map((m) => [m[1], m[2]]);
const web = process.argv.includes('--verses') ? read('../public/data/search/web.json').books : null;
const only = process.argv.filter((a) => /^[1-3]?[A-Z][a-z]+$/.test(a));
const problems = [];
const say = (b, s) => problems.push(`${b}: ${s}`);

/** "12:1–25:18", "3:7–31", "1–2", "16" -> [chapter, verse, chapter, verse] */
function span(b, s) {
  const m = /^(\d+)(?::(\d+))?(?:–(?:(\d+):)?(\d+))?$/.exec(s);
  if (!m) return say(b, `unreadable reference ${s}`), null;
  const c1 = +m[1];
  const v1 = m[2] ? +m[2] : 1;
  const c2 = m[3] ? +m[3] : m[2] || !m[4] ? c1 : +m[4];
  const v2 = m[3] || (m[2] && m[4]) ? +m[4] : m[2] ? v1 : counts[b][c2 - 1];
  const bad = !counts[b][c1 - 1] || !counts[b][c2 - 1] || v1 > counts[b][c1 - 1] || v2 > counts[b][c2 - 1] || c2 < c1 || (c1 === c2 && v2 < v1);
  if (bad) return say(b, `no such verses: ${s}`), null;
  return [c1, v1, c2, v2];
}

let refs = 0;
for (const [b] of books) {
  const x = BOOK_INTROS[b];
  if (!x) { say(b, 'missing'); continue; }
  let next = [1, 1];
  for (const [r] of x.outline) {
    const s = span(b, r);
    if (!s) continue;
    if (s[0] !== next[0] || s[1] !== next[1]) say(b, `outline: expected ${next.join(':')} at ${r}`);
    next = s[3] === counts[b][s[2] - 1] ? [s[2] + 1, 1] : [s[2], s[3] + 1];
  }
  if (next[0] !== counts[b].length + 1) say(b, `outline stops before ${next.join(':')}`);
  const found = x.keys.map(([r, t]) => [b, r, t]);
  const prose = [x.writer, x.written, x.covers, x.readers, x.about, x.context, ...x.outline.map((o) => o[1]), ...x.keys.map((k) => k[1])].filter(Boolean).join(' ¶ ');
  const names = books.map(([o, n]) => [n, o]).concat([['Psalm', 'Ps']]).sort((p, q) => q[0].length - p[0].length);
  const re = new RegExp(`(?<![\\w] )(${names.map((n) => n[0]).join('|')}) (\\d+(?::\\d+)?(?:–(?:\\d+:)?\\d+)?)`, 'g');
  for (const m of prose.matchAll(re)) found.push([Object.fromEntries(names)[m[1]], m[2], '… ' + prose.slice(Math.max(0, m.index - 90), m.index).split('¶').pop().trim()]);
  if (/['"]/.test(prose)) say(b, 'straight quotes');
  for (const [o, r, t] of found) {
    refs++;
    const s = span(o, r);
    if (s && web && (!only.length || only.includes(b)) && r.includes(':')) {
      const words = [];
      for (let c = s[0], v = s[1]; (c < s[2] || v <= s[3]) && words.join(' ').length < 150; v++) {
        if (v > counts[o][c - 1]) { c++; v = 0; continue; }
        words.push(web[o][c - 1][v - 1]);
      }
      console.log(`${b} | ${t.slice(-75)} | ${o} ${r} | ${words.join(' ').slice(0, 130)}`);
    }
  }
}
for (const b of Object.keys(BOOK_INTROS)) if (!books.some((x) => x[0] === b)) say(b, 'not a book');
console.log(problems.length ? problems.join('\n') : `All 66 introductions checked: ${refs} references.`);
process.exitCode = problems.length ? 1 : 0;
