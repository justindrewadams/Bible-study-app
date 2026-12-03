/**
 * Daily reminders for study plans.
 *
 * - In the iPhone and Android apps: real notifications, scheduled on the phone itself (nothing is sent from a
 *   server). Each one names the plan and the day's steps ("Day 5 of 30: Mark 1–3"), never Bible wording, as the
 *   publishers' terms require. A reminder is skipped on a day you've already done something in the plan.
 * - On the website: "Add to my calendar" downloads a calendar file with one event a day, since a website
 *   can't remind you reliably when it's closed.
 *
 * The reminder times are kept on this device only ("planReminders"): a phone and a computer each decide
 * whether to remind you.
 */
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { Plan } from '../data/plans';
import { dayLabel, findPlan, getPlanProgress, nextDay, today, type PlanProgress } from './plans';

const KEY = 'planReminders';
/** iPhones keep at most 64 waiting notifications for an app; stay under that across every plan */
const BUDGET = 60;
const SITE = 'https://ancientpathfinder.com/';

/** Running inside the iPhone or Android app, with notifications built in (older app versions lack them). */
export const nativeReminders = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('LocalNotifications');

export type Reminders = Record<string, string>; // plan id -> "07:30"

export function getReminders(): Reminders {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (v && typeof v === 'object') {
      const out: Reminders = {};
      for (const [k, t] of Object.entries(v)) if (typeof t === 'string' && /^\d{2}:\d{2}$/.test(t)) out[k] = t;
      return out;
    }
  } catch {
    /* ignore */
  }
  return {};
}

function saveReminders(r: Reminders) {
  try {
    localStorage.setItem(KEY, JSON.stringify(r));
  } catch {
    /* ignore */
  }
}

/**
 * Turn a plan's reminder on (at "HH:MM") or off (null). Asks for permission the first time.
 * Returns false if the phone refused permission.
 */
export async function setReminder(planId: string, time: string | null): Promise<boolean> {
  const r = getReminders();
  if (time) {
    if (nativeReminders()) {
      let perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') return false;
    }
    r[planId] = time;
  } else delete r[planId];
  saveReminders(r);
  await scheduleReminders();
  return true;
}

const at = (date: Date, time: string) => {
  const [h, m] = time.split(':').map(Number);
  const d = new Date(date);
  d.setHours(h, m, 0, 0);
  return d;
};

let queue = Promise.resolve();
/** Clears the waiting reminders and schedules them afresh from where each plan is now. */
export function scheduleReminders(progress: PlanProgress = getPlanProgress()): Promise<void> {
  if (!nativeReminders()) return Promise.resolve();
  queue = queue.then(() => doSchedule(progress)).catch(() => {});
  return queue;
}

async function doSchedule(progress: PlanProgress) {
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  const r = getReminders();
  const plans = Object.keys(r)
    .filter((id) => progress[id])
    .sort()
    .map((id) => findPlan(id))
    .filter((p): p is Plan => !!p);
  if (!plans.length) return;
  const each = Math.max(3, Math.floor(BUDGET / plans.length));
  const now = new Date();
  const notifications = plans.flatMap((plan, pi) => {
    const p = progress[plan.id];
    const time = r[plan.id];
    const first = nextDay(plan, p);
    // not today if you've already done something in this plan today, or the time has passed
    const start = new Date(now);
    if (p.a === today() || at(now, time) <= now) start.setDate(start.getDate() + 1);
    const count = Math.min(each, plan.days.length - first);
    return Array.from({ length: Math.max(0, count) }, (_, k) => {
      const when = at(start, time);
      when.setDate(when.getDate() + k);
      const day = first + k;
      return {
        id: 1000 + pi * 100 + k,
        title: plan.title,
        body: `Day ${day + 1} of ${plan.days.length}: ${dayLabel(plan, day)}`.slice(0, 180),
        schedule: { at: when, allowWhileIdle: true },
        extra: { plan: plan.id },
      };
    });
  });
  if (notifications.length) await LocalNotifications.schedule({ notifications });
}

/** Tapping a reminder opens its plan (the app calls this once at start). */
export function listenForReminderTaps(open: (planId: string) => void) {
  if (!nativeReminders()) return;
  LocalNotifications.addListener('localNotificationActionPerformed', (a) => {
    const id = a.notification.extra?.plan;
    if (typeof id === 'string') open(id);
  }).catch(() => {});
}

// ---------------------------------------------------------------- calendar file (website)

const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const icsDate = (d: Date) =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T${String(
    d.getHours(),
  ).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00`;

/** A calendar file with one 15-minute event a day for the days still to do, at `time` (local time). */
export function downloadCalendar(plan: Plan, time: string) {
  const first = nextDay(plan, getPlanProgress()[plan.id]);
  const start = new Date();
  if (at(start, time) <= start) start.setDate(start.getDate() + 1);
  const stamp = icsDate(new Date()).replace(/T.*/, 'T000000');
  const link = `${SITE}#plans/${plan.id}`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ancient Pathfinder//Study plans//EN', 'CALSCALE:GREGORIAN'];
  for (let day = first; day < plan.days.length; day++) {
    const when = at(start, time);
    when.setDate(when.getDate() + (day - first));
    const end = new Date(when.getTime() + 15 * 60000);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${plan.id}-${day}-${stamp}@ancientpathfinder.com`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsDate(when)}`,
      `DTEND:${icsDate(end)}`,
      `SUMMARY:${icsText(`${plan.title}: day ${day + 1}`)}`,
      `DESCRIPTION:${icsText(`${dayLabel(plan, day)}\n${link}`)}`,
      `URL:${link}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  // calendar lines are folded at 75 characters
  const fold = (l: string) => l.match(/.{1,74}/g)!.join('\r\n ');
  const blob = new Blob([lines.map(fold).join('\r\n') + '\r\n'], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${plan.title.replace(/[^A-Za-z0-9 ]+/g, '').trim() || 'Study plan'}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
