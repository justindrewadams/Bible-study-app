/**
 * Study plans: a list of days, each with a few steps that open part of the app (a chapter, a journey stop, a
 * list item, a period, a person, a nation, a spot in Jerusalem, a Gospel comparison, a word study).
 * Plans are built here from the app's own data, so they stay in step with it. Progress lives in lib/plans.ts.
 * Nothing here holds Bible wording: steps are references, and labels are the app's own titles.
 */
import { BOOKS, getBook } from './books';
import { PERIODS } from './periods';
import { NATIONS } from './nations';
import { SPOTS } from './jerusalem';
import { PARALLELS } from './parallels';
import verseCounts from './verseCounts.json';
import { JOURNEYS, type Journey } from '../lib/journeys';
import { LISTS, type StudyList } from '../lib/lists';

export type PlanStep =
  /** chapters `from`–`to` of one book */
  | { k: 'read'; book: string; from: number; to: number }
  /** a verse to read (OSIS "John.3.16") */
  | { k: 'verse'; ref: string }
  | { k: 'stop'; journey: string; i: number }
  | { k: 'item'; list: string; i: number }
  | { k: 'period'; id: string }
  | { k: 'person'; slug: string; name: string }
  | { k: 'nation'; id: string }
  | { k: 'spot'; id: string }
  | { k: 'compare'; id: string }
  /** a verse with its Hebrew or Greek words open */
  | { k: 'words'; ref: string; word: string };

export interface PlanDay {
  /** shown above the day's steps, e.g. a period or journey name */
  title?: string;
  steps: PlanStep[];
}

export const PLAN_GROUPS = ['Reading the Bible', 'Journeys on the map', 'Study lists', 'Around the app', 'Your own'] as const;
export type PlanGroup = (typeof PLAN_GROUPS)[number];

export interface Plan {
  id: string;
  title: string;
  group: PlanGroup;
  summary: string;
  color: string;
  days: PlanDay[];
}

// ---------------------------------------------------------------- helpers

const VC = verseCounts as Record<string, number[]>;
interface Ch {
  book: string;
  ch: number;
  verses: number;
}
const chaptersOf = (book: string, from = 1, to = getBook(book).chapters): Ch[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ book, ch: from + i, verses: VC[book]?.[from + i - 1] ?? 25 }));
const booksBetween = (first: string, last: string) => {
  const a = BOOKS.findIndex((b) => b.osis === first);
  const b = BOOKS.findIndex((x) => x.osis === last);
  return BOOKS.slice(a, b + 1).flatMap((x) => chaptersOf(x.osis));
};

/** consecutive chapters of one book become one step */
function readSteps(chs: Ch[]): PlanStep[] {
  const out: { k: 'read'; book: string; from: number; to: number }[] = [];
  for (const c of chs) {
    const last = out[out.length - 1];
    if (last && last.book === c.book && last.to === c.ch - 1) last.to = c.ch;
    else out.push({ k: 'read', book: c.book, from: c.ch, to: c.ch });
  }
  return out;
}

/**
 * Splits chapters into `n` days. By verses (so Psalm 119 or a long Genesis chapter doesn't make a heavy day),
 * or by chapter count (Psalms in 30 days: five a day, as people expect).
 */
function splitDays(chs: Ch[], n: number, by: 'verses' | 'chapters' = 'verses', title?: (first: Ch) => string | undefined): PlanDay[] {
  const weight = (c: Ch) => (by === 'verses' ? c.verses : 1);
  const total = chs.reduce((s, c) => s + weight(c), 0);
  const days: Ch[][] = [];
  let acc = 0;
  let cur: Ch[] = [];
  chs.forEach((c, i) => {
    cur.push(c);
    acc += weight(c);
    const left = chs.length - i - 1;
    const daysLeft = n - days.length - 1;
    // close the day at its share of the total, keeping at least one chapter for each day still to come
    if (daysLeft > 0 && (acc >= (total * (days.length + 1)) / n || left <= daysLeft)) {
      days.push(cur);
      cur = [];
    }
  });
  if (cur.length) days.push(cur);
  return days.map((d) => ({ title: title?.(d[0]), steps: readSteps(d) }));
}

const perItem = <T,>(items: T[], size: number, step: (x: T) => PlanStep, title?: (x: T) => string): PlanDay[] => {
  const out: PlanDay[] = [];
  for (let i = 0; i < items.length; i += size) {
    const part = items.slice(i, i + size);
    out.push({ title: title?.(part[0]), steps: part.map(step) });
  }
  return out;
};

const journey = (id: string) => JOURNEYS.find((j) => j.id === id)!;
const list = (id: string) => LISTS.find((l) => l.id === id)!;

/** a journey's stops, `size` a day, titled with the journey's name */
const journeyDays = (ids: string[], size: number) =>
  ids.flatMap((id) => {
    const j = journey(id);
    return perItem(j.stops.map((_, i) => i), size, (i) => ({ k: 'stop', journey: id, i }), () => j.title);
  });
/** a list's items, one a day */
const listDays = (ids: string[]) =>
  ids.flatMap((id) => {
    const l = list(id);
    return perItem(l.items.map((_, i) => i), 1, (i) => ({ k: 'item', list: id, i }), (i) => l.items[i].t);
  });

/** Where a feast was first commanded, when that is outside the Leviticus 23 passage its list item opens. */
const FEAST_ORIGINS: Record<string, string> = {
  Sabbath: 'Exod.20.8',
  Passover: 'Exod.12.3',
  'Unleavened Bread': 'Exod.12.17',
  Weeks: 'Exod.34.22',
  'Day of Atonement': 'Lev.16.29',
  Purim: 'Esth.9.20',
};

/**
 * The feasts, one at a time: how each was given ("feasts"), then where it's kept or mentioned later
 * ("feasts-later", whose titles start with the feast's name: "Passover: kept at Gilgal"). A feast with many
 * later passages takes two days, Old Testament then New.
 */
function feastDays(): PlanDay[] {
  const later = list('feasts-later').items.map((it, i) => ({
    feast: it.t.split(':')[0],
    nt: BOOKS.findIndex((b) => b.osis === it.ref.split('.')[0]) >= 39,
    step: { k: 'item', list: 'feasts-later', i } as PlanStep,
  }));
  const days = (title: string, first: PlanStep[], items: typeof later): PlanDay[] => {
    const ot = items.filter((x) => !x.nt);
    const nt = items.filter((x) => x.nt);
    if (items.length <= 8 || !ot.length || !nt.length) return [{ title, steps: [...first, ...items.map((x) => x.step)] }];
    return [
      { title: `${title}: Old Testament`, steps: [...first, ...ot.map((x) => x.step)] },
      { title: `${title}: New Testament`, steps: nt.map((x) => x.step) },
    ];
  };
  return [
    ...list('feasts').items.flatMap((it, i) => {
      const name = it.t.replace(/^The | \(.*$/g, '');
      const origin = FEAST_ORIGINS[name];
      return days(
        it.t,
        [...(origin ? [{ k: 'verse' as const, ref: origin }] : []), { k: 'item', list: 'feasts', i }],
        later.filter((x) => x.feast === name),
      );
    }),
    ...days('All the feasts together', [], later.filter((x) => x.feast === 'All the feasts')),
  ];
}

// ---------------------------------------------------------------- the plans

/** The Bible in history order: each period's chapters, in the order of the 17 periods. */
function historyOrder(): PlanDay[] {
  const seen = new Set<string>();
  const chs: (Ch & { period: string })[] = [];
  for (const p of PERIODS) {
    for (const r of p.passages) {
      for (const c of chaptersOf(r.book, r.from, r.to)) {
        const key = `${c.book}.${c.ch}`;
        if (seen.has(key)) continue;
        seen.add(key);
        chs.push({ ...c, period: p.name });
      }
    }
  }
  // any chapter the periods don't place (there shouldn't be one) is read at the end
  for (const b of BOOKS) for (const c of chaptersOf(b.osis)) if (!seen.has(`${c.book}.${c.ch}`)) chs.push({ ...c, period: 'More' });
  return splitDays(chs, 365, 'verses', (c) => (c as Ch & { period: string }).period);
}

/** A person a day, with a verse to read about them. */
const PEOPLE: [slug: string, name: string, ref: string][] = [
  ['adam_78', 'Adam', 'Gen.2.7'],
  ['eve_1231', 'Eve', 'Gen.3.20'],
  ['enoch_1192', 'Enoch', 'Gen.5.24'],
  ['noah_2210', 'Noah', 'Gen.6.8'],
  ['abraham_58', 'Abraham', 'Gen.12.1'],
  ['sarah_2473', 'Sarah', 'Gen.18.14'],
  ['isaac_616', 'Isaac', 'Gen.22.2'],
  ['rebekah_2401', 'Rebekah', 'Gen.24.58'],
  ['israel_682', 'Jacob (Israel)', 'Gen.32.28'],
  ['joseph_1710', 'Joseph', 'Gen.50.20'],
  ['moses_2108', 'Moses', 'Exod.3.10'],
  ['aaron_1', 'Aaron', 'Exod.28.1'],
  ['miriam_2087', 'Miriam', 'Exod.15.20'],
  ['caleb_537', 'Caleb', 'Num.14.24'],
  ['joshua_1727', 'Joshua', 'Josh.24.15'],
  ['rahab_2388', 'Rahab', 'Josh.2.11'],
  ['deborah_997', 'Deborah', 'Judg.4.4'],
  ['gideon_1314', 'Gideon', 'Judg.6.12'],
  ['samson_2468', 'Samson', 'Judg.16.28'],
  ['ruth_2450', 'Ruth', 'Ruth.1.16'],
  ['hannah_1400', 'Hannah', '1Sam.1.27'],
  ['samuel_2469', 'Samuel', '1Sam.3.10'],
  ['saul_2478', 'Saul', '1Sam.15.22'],
  ['david_994', 'David', '1Sam.16.7'],
  ['jonathan_1692', 'Jonathan', '1Sam.18.1'],
  ['solomon_2762', 'Solomon', '1Kgs.3.9'],
  ['elijah_1131', 'Elijah', '1Kgs.18.21'],
  ['elisha_1153', 'Elisha', '2Kgs.2.9'],
  ['hezekiah_1512', 'Hezekiah', '2Kgs.18.5'],
  ['josiah_1730', 'Josiah', '2Kgs.23.25'],
  ['isaiah_617', 'Isaiah', 'Isa.6.8'],
  ['jeremiah_853', 'Jeremiah', 'Jer.1.5'],
  ['daniel_975', 'Daniel', 'Dan.6.10'],
  ['esther_1343', 'Esther', 'Esth.4.14'],
  ['nehemiah_2172', 'Nehemiah', 'Neh.2.4'],
  ['job_1639', 'Job', 'Job.19.25'],
  ['jonah_1689', 'Jonah', 'Jonah.2.9'],
  ['mary_1938', 'Mary, the mother of Jesus', 'Luke.1.38'],
  ['john_1676', 'John the Baptist', 'John.1.29'],
  ['peter_2745', 'Simon Peter', 'Matt.16.16'],
  ['john_1677', 'John the apostle', 'John.20.31'],
  ['mary_1943', 'Mary Magdalene', 'John.20.18'],
  ['martha_1937', 'Martha', 'John.11.27'],
  ['nicodemus_2204', 'Nicodemus', 'John.3.4'],
  ['stephen_2802', 'Stephen', 'Acts.7.59'],
  ['barnabas_1722', 'Barnabas', 'Acts.11.24'],
  ['paul_2479', 'Paul', 'Acts.9.15'],
  ['priscilla_2370', 'Priscilla', 'Acts.18.26'],
  ['timotheus_2863', 'Timothy', '2Tim.3.15'],
];

/** Words of the faith: a verse, and the word to look up in its Hebrew or Greek. */
const WORDS: [ref: string, word: string][] = [
  ['Gen.15.6', 'believed'],
  ['Exod.34.6', 'steadfast love'],
  ['Deut.6.4', 'one'],
  ['Ps.23.1', 'shepherd'],
  ['Isa.53.5', 'healed'],
  ['Mic.6.8', 'justice'],
  ['John.1.1', 'the Word'],
  ['John.3.16', 'loved'],
  ['Acts.2.38', 'repent'],
  ['Rom.3.24', 'justified'],
  ['Rom.12.1', 'worship'],
  ['Eph.2.8', 'grace'],
  ['Heb.11.1', 'faith'],
  ['1John.1.9', 'confess'],
];

/** The plans, built the first time they're needed. */
let built: Plan[] | null = null;
export function builtInPlans(): Plan[] {
  built ??= makePlans();
  return built;
}

function makePlans(): Plan[] {
  const whole = BOOKS.flatMap((b) => chaptersOf(b.osis));
  const passion = journey('passion');
  const passionDays: PlanDay[] = [];
  // one day of the plan for each day of the week: the stops before the week join the Saturday, Thursday night
  // joins Thursday, and the Sabbath in the tomb gets its own day, so the plan keeps pace with the calendar
  passion.stops.forEach((s, i) => {
    const day = s.day === 'Before the week' ? 'Saturday' : (s.day ?? '').replace(/ night$/, '');
    if (s.day === 'Sunday' && passionDays[passionDays.length - 1]?.title === 'Friday')
      passionDays.push({ title: 'Saturday', steps: [{ k: 'verse', ref: 'Luke.23.56' }] });
    const last = passionDays[passionDays.length - 1];
    if (last && last.title === day) last.steps.push({ k: 'stop', journey: 'passion', i });
    else passionDays.push({ title: day, steps: [{ k: 'stop', journey: 'passion', i }] });
  });

  return [
    // ---- Reading the Bible
    {
      id: 'bible-year',
      title: 'The whole Bible in a year',
      group: 'Reading the Bible',
      color: '#1f5fbf',
      summary: 'Genesis to Revelation in 365 days, about three or four chapters a day, evened out by length.',
      days: splitDays(whole, 365),
    },
    {
      id: 'bible-history',
      title: 'The Bible in history order',
      group: 'Reading the Bible',
      color: '#8a5a2b',
      summary:
        'The whole Bible in a year, read in the order things happened: through the 17 periods of Bible history, with Job among the patriarchs and the prophets in their kings’ days.',
      days: historyOrder(),
    },
    {
      id: 'nt-90',
      title: 'The New Testament in 90 days',
      group: 'Reading the Bible',
      color: '#2e8a55',
      summary: 'Matthew to Revelation in three months, about three chapters a day.',
      days: splitDays(booksBetween('Matt', 'Rev'), 90),
    },
    {
      id: 'gospels-30',
      title: 'The Gospels in 30 days',
      group: 'Reading the Bible',
      color: '#c23b2e',
      summary: 'Matthew, Mark, Luke and John in a month: the life of Jesus, three chapters a day.',
      days: splitDays(booksBetween('Matt', 'John'), 30),
    },
    {
      id: 'psalms-30',
      title: 'The Psalms in 30 days',
      group: 'Reading the Bible',
      color: '#7d4fa6',
      summary: 'All 150 psalms in a month, five a day.',
      days: splitDays(chaptersOf('Ps'), 30, 'chapters'),
    },
    {
      id: 'proverbs-31',
      title: 'Proverbs in a month',
      group: 'Reading the Bible',
      color: '#d19a12',
      summary: 'One chapter of Proverbs a day for 31 days: a chapter for each day of the month.',
      days: splitDays(chaptersOf('Prov'), 31, 'chapters'),
    },
    {
      id: 'acts-28',
      title: 'Acts in 28 days',
      group: 'Reading the Bible',
      color: '#2f6db5',
      summary: 'The early church, one chapter a day. Paul’s journeys are on the map as you read.',
      days: splitDays(chaptersOf('Acts'), 28, 'chapters'),
    },
    {
      id: 'paul-letters-30',
      title: 'Paul’s letters in 30 days',
      group: 'Reading the Bible',
      color: '#5b3a8c',
      summary: 'Romans to Philemon in a month, about three chapters a day.',
      days: splitDays(booksBetween('Rom', 'Phlm'), 30),
    },

    // ---- Journeys on the map
    {
      id: 'walk-with-paul',
      title: 'Walk with Paul',
      group: 'Journeys on the map',
      color: '#c2410c',
      summary: 'Paul’s three missionary journeys and his voyage to Rome, two stops a day, each with its verse and the route on the map.',
      days: journeyDays(['paul1', 'paul2', 'paul3', 'rome'], 2),
    },
    {
      id: 'life-of-jesus',
      title: 'The life of Jesus on the map',
      group: 'Journeys on the map',
      color: '#b91c1c',
      summary: 'From Bethlehem to the Mount of Olives, one stop a day.',
      days: journeyDays(['jesus'], 1),
    },
    {
      id: 'passion-days',
      title: 'Passion Week, day by day',
      group: 'Journeys on the map',
      color: '#7f1d1d',
      summary:
        'The last week of Jesus’ life, one day of the week at a time. Start it on the Saturday before Palm Sunday to keep pace with the week itself, ending on Easter morning.',
      days: passionDays,
    },
    {
      id: 'patriarchs',
      title: 'The patriarchs: Abraham, Jacob and Joseph',
      group: 'Journeys on the map',
      color: '#a16207',
      summary: 'Follow Abraham from Ur, Jacob to Haran and back, and Joseph down to Egypt, two stops a day.',
      days: journeyDays(['abraham', 'jacob', 'joseph'], 2),
    },
    {
      id: 'egypt-to-canaan',
      title: 'From Egypt to the Promised Land',
      group: 'Journeys on the map',
      color: '#0f766e',
      summary: 'The Exodus, the wilderness years and the conquest of Canaan, two stops a day.',
      days: journeyDays(['exodus', 'conquest'], 2),
    },

    // ---- Study lists
    ...(
      [
        ['miracles-plan', 'Miracles of Jesus', ['miracles'], 'One miracle a day, with its place on the map when it has one.'],
        ['parables-plan', 'Parables of Jesus', ['parables'], 'One parable a day.'],
        ['women-plan', 'Women of the Bible', ['women'], 'One woman of the Bible a day, from Eve to Lois and Eunice.'],
        ['kings-plan', 'Kings of Israel and Judah', ['kings-united', 'kings-israel', 'kings-judah'], 'Saul to Zedekiah, one king a day, with his reign and whether he did good or evil.'],
        ['prophets-plan', 'The writing prophets', ['prophets'], 'One prophet a day: who he was, when he spoke, and where.'],
        ['faith-plan', 'The Hall of Faith', ['hall-of-faith'], 'The people of Hebrews 11, one a day.'],
        ['john-plan', 'Signs and “I Am” sayings in John', ['signs-john', 'i-am'], 'The seven signs, then the “I Am” statements, one a day.'],
        ['acts-plan', 'Conversions and baptisms in Acts', ['conversions', 'baptisms'], 'How people became Christians in the New Testament, one account a day.'],
      ] as [string, string, string[], string][]
    ).map(([id, title, ids, summary]) => ({
      id,
      title,
      group: 'Study lists' as const,
      color: list(ids[0]).color,
      summary,
      days: listDays(ids),
    })),
    {
      id: 'feasts-plan',
      title: 'The feasts of the Bible',
      group: 'Study lists',
      color: list('feasts').color,
      summary:
        'One feast at a time: how God gave it and what it remembered, then where it was kept or mentioned later, from the wilderness to the New Testament letters.',
      days: feastDays(),
    },

    // ---- Around the app
    {
      id: 'big-story',
      title: 'The big story in 17 days',
      group: 'Around the app',
      color: '#6b8e23',
      summary: 'The whole Bible’s story, one period a day: its summary, people and events, then a key moment to read.',
      days: PERIODS.map((p) => ({
        title: p.name,
        steps: [{ k: 'period', id: p.id }, ...(p.events[0] ? [{ k: 'verse' as const, ref: p.events[0].ref }] : [])],
      })),
    },
    {
      id: 'person-a-day',
      title: 'A person a day',
      group: 'Around the app',
      color: '#be185d',
      summary: `${PEOPLE.length} people of the Bible, Adam to Timothy: their card and family tree, then a verse about them.`,
      days: PEOPLE.map(([slug, name, ref]) => ({ title: name, steps: [{ k: 'person', slug, name }, { k: 'verse', ref }] })),
    },
    {
      id: 'nations-plan',
      title: 'Nations of the Bible',
      group: 'Around the app',
      color: '#15803d',
      summary: `${NATIONS.length} nations and peoples, one a day: where they lived, where they came from, and their story.`,
      days: NATIONS.map((n) => ({
        title: n.name,
        steps: [{ k: 'nation', id: n.id }, ...(n.refs[0] ? [{ k: 'verse' as const, ref: n.refs[0].ref }] : [])],
      })),
    },
    {
      id: 'jerusalem-plan',
      title: 'Jerusalem in Jesus’ day',
      group: 'Around the app',
      color: '#a16207',
      summary: `A walk around the city and the temple, one of ${SPOTS.length} places a day, with its verses.`,
      days: SPOTS.map((s) => ({
        title: s.name,
        steps: [{ k: 'spot', id: s.id }, ...(s.refs[0] ? [{ k: 'verse' as const, ref: s.refs[0].ref }] : [])],
      })),
    },
    {
      id: 'gospels-side-by-side',
      title: 'The Gospels side by side',
      group: 'Around the app',
      color: '#9f1239',
      summary: 'One event a day, with each Gospel’s account side by side: what each writer tells, and how they fit together.',
      days: PARALLELS.map((p) => ({ title: p.title, steps: [{ k: 'compare', id: p.id }] })),
    },
    {
      id: 'words-of-faith',
      title: 'Words of the faith',
      group: 'Around the app',
      color: '#1e40af',
      summary: 'Fourteen great words of the Bible, one a day, looked up in the Hebrew or Greek: faith, grace, love, repent and more.',
      days: WORDS.map(([ref, word]) => ({ title: word.replace(/^./, (c) => c.toUpperCase()), steps: [{ k: 'words', ref, word }] })),
    },
  ];
}

/** A plan from your own journey or list (signed in): one stop or item a day. Ids "my-journey:<id>" / "my-list:<id>". */
export function planFromMine(kind: 'journey' | 'list', j: Journey | StudyList, noteId: string): Plan {
  if (kind === 'journey') {
    const jj = j as Journey;
    return {
      id: `my-journey:${noteId}`,
      title: jj.title || 'My journey',
      group: 'Your own',
      color: jj.color,
      summary: jj.summary || 'Your journey, one stop a day.',
      days: jj.stops.map((s, i) => ({ title: s.place, steps: [{ k: 'stop', journey: jj.id, i }] })),
    };
  }
  const l = j as StudyList;
  return {
    id: `my-list:${noteId}`,
    title: l.title || 'My list',
    group: 'Your own',
    color: l.color,
    summary: l.summary || 'Your list, one item a day.',
    days: l.items.map((it, i) => ({ title: it.t, steps: [{ k: 'item', list: l.id, i }] })),
  };
}
