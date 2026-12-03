/**
 * Study plans (#plans, #plans/<id>): the plans to choose from, the ones you've started, and each plan's days.
 * Tapping a step opens it in the app (App.tsx), and the plan bar under the reader walks you through the day.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { PLAN_GROUPS, type Plan } from '../data/plans';
import {
  allPlans,
  dayLabel,
  daysDone,
  findPlan,
  isTicked,
  nextDay,
  restartPlan,
  setDayDone,
  startPlan,
  stepKind,
  stepLabel,
  stopPlan,
  usePlanProgress,
  type Progress,
} from '../lib/plans';
import { shareable } from '../lib/share';
import ShareButton from './ShareButton';
import { downloadCalendar, getReminders, nativeReminders, setReminder } from '../lib/reminders';

interface Props {
  route: string;
  signedIn: boolean;
  onOpenStep: (plan: Plan, day: number, step: number) => void;
  onClose: () => void;
}

const fmtDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

const openPlan = (id?: string) => {
  window.location.hash = id ? `plans/${id}` : 'plans';
};

export default function PlansPage({ route, signedIn, onOpenStep, onClose }: Props) {
  const id = route.startsWith('#plans/') ? decodeURIComponent(route.slice('#plans/'.length)) : null;
  const progress = usePlanProgress();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
  }, [id]);
  const plan = id ? findPlan(id) : undefined;

  return (
    <div className="periods-page plans-page" ref={ref}>
      <div className="periods-bar">
        <button className="bar-back" onClick={onClose}>
          ‹ Back to reading
        </button>
        {plan ? (
          <button className="link-button plans-crumb" onClick={() => openPlan()}>
            All plans
          </button>
        ) : null}
        <span className="bar-title">{plan ? plan.title : 'Study plans'}</span>
      </div>
      {id && !plan ? (
        <div className="periods-inner">
          <p className="muted">This plan isn’t available. It may have been one of your own journeys or lists that was deleted.</p>
          <button className="btn" onClick={() => openPlan()}>
            See all plans
          </button>
        </div>
      ) : plan ? (
        <PlanDetail plan={plan} progress={progress[plan.id]} signedIn={signedIn} onOpenStep={onOpenStep} />
      ) : (
        <PlanList progress={progress} signedIn={signedIn} onOpenStep={onOpenStep} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- all plans

function PlanList({ progress, signedIn, onOpenStep }: { progress: Record<string, Progress>; signedIn: boolean; onOpenStep: Props['onOpenStep'] }) {
  const plans = useMemo(() => allPlans(), []);
  const started = plans
    .filter((p) => progress[p.id])
    .sort((a, b) => (progress[b.id].a ?? progress[b.id].s).localeCompare(progress[a.id].a ?? progress[a.id].s));
  return (
    <>
      <section className="hero people-hero plans-hero">
        <div className="hero-text">
          <h1>Study plans</h1>
          <p>
            Read the Bible, follow the journeys, and work through the lists, periods, people and places, a little each
            day.{' '}
            <span className="hero-more">
              Go at your own pace: a missed day waits for you. {signedIn ? 'Your progress is saved to your account.' : 'Sign in to keep your progress on all your devices.'}
            </span>
          </p>
        </div>
      </section>
      <div className="periods-inner plans-inner">
        {started.length > 0 && (
          <section className="plans-section">
            <h2>Your plans</h2>
            <div className="plans-mine">
              {started.map((p) => {
                const pr = progress[p.id];
                const next = nextDay(p, pr);
                const done = daysDone(pr).size;
                const finished = next >= p.days.length;
                return (
                  <div key={p.id} className="plan-card" style={{ '--c': p.color } as React.CSSProperties}>
                    <button className="plan-card-title" onClick={() => openPlan(p.id)}>
                      {p.title}
                    </button>
                    <div className="plan-progress" aria-label={`${done} of ${p.days.length} days done`}>
                      <span style={{ width: `${(100 * done) / p.days.length}%` }} />
                    </div>
                    <div className="small muted">
                      {finished ? 'Finished · well done!' : `Day ${next + 1} of ${p.days.length}`} · {done} done
                    </div>
                    {!finished && (
                      <button className="btn primary plan-continue" onClick={() => onOpenStep(p, next, 0)}>
                        <span className="plan-continue-day">Day {next + 1}</span> {dayLabel(p, next)} ›
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
        {PLAN_GROUPS.map((g) => {
          const inGroup = plans.filter((p) => p.group === g);
          if (g === 'Your own' && !signedIn) return null;
          return (
            <section key={g} className="plans-section">
              <h2>{g}</h2>
              {g === 'Your own' && !inGroup.length && (
                <p className="muted small">Make a journey or a list in My Content, and it appears here as a plan: one stop or item a day.</p>
              )}
              <ul className="plans-catalog">
                {inGroup.map((p) => (
                  <li key={p.id} style={{ '--c': p.color } as React.CSSProperties}>
                    <button className="plan-row" onClick={() => openPlan(p.id)}>
                      <span className="plan-row-title">{p.title}</span>
                      <span className="plan-row-len">
                        {p.days.length} day{p.days.length === 1 ? '' : 's'}
                        {progress[p.id] ? ' · started' : ''}
                      </span>
                      <span className="plan-row-sum">{p.summary}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- one plan

function PlanDetail({ plan, progress, signedIn, onOpenStep }: { plan: Plan; progress: Progress | undefined; signedIn: boolean; onOpenStep: Props['onOpenStep'] }) {
  const done = daysDone(progress);
  const next = nextDay(plan, progress);
  const finished = progress && next >= plan.days.length;
  const [showAll, setShowAll] = useState(false);
  const [confirm, setConfirm] = useState<'stop' | 'restart' | null>(null);
  // long plans show a window around where you are
  const from = showAll ? 0 : Math.max(0, Math.min(next, plan.days.length) - 2);
  const to = showAll ? plan.days.length : Math.min(plan.days.length, from + 14);
  const days = plan.days.slice(from, to);
  const currentRef = useRef<HTMLLIElement>(null);

  return (
    <div className="periods-inner plans-inner plan-detail" style={{ '--c': plan.color } as React.CSSProperties}>
      <header className="plan-head">
        <p className="plan-kicker">{plan.group}</p>
        <h1>{plan.title}</h1>
        <p>{plan.summary}</p>
        <p className="small muted">
          {plan.days.length} day{plan.days.length === 1 ? '' : 's'}
          {progress ? ` · started ${fmtDate(progress.s)} · ${done.size} done` : ''}
        </p>
        {progress && (
          <div className="plan-progress big" aria-label={`${done.size} of ${plan.days.length} days done`}>
            <span style={{ width: `${(100 * done.size) / plan.days.length}%` }} />
          </div>
        )}
        <div className="plan-actions">
          {!progress ? (
            <button
              className="btn primary"
              onClick={() => {
                startPlan(plan.id);
                onOpenStep(plan, 0, 0);
              }}
            >
              Start this plan ›
            </button>
          ) : finished ? (
            <span className="plan-finished">Finished · well done!</span>
          ) : (
            <button className="btn primary" onClick={() => onOpenStep(plan, next, 0)}>
              Continue: day {next + 1} ›
            </button>
          )}
          {shareable(plan.id) && <ShareButton className="btn plan-share" target={{ k: 'plan', id: plan.id, title: plan.title }} />}
          {progress && (
            <>
              <button className="btn" onClick={() => setConfirm('restart')}>
                Start again
              </button>
              <button className="btn" onClick={() => setConfirm('stop')}>
                Stop this plan
              </button>
            </>
          )}
        </div>
        {confirm && (
          <div className="plan-confirm" role="alert">
            <p>
              {confirm === 'stop'
                ? 'Stop this plan? It leaves your plans, and its progress is forgotten.'
                : 'Start again from day 1? The days you’ve done are cleared.'}
            </p>
            <button
              className="btn primary"
              onClick={() => {
                if (confirm === 'stop') {
                  stopPlan(plan.id);
                  setReminder(plan.id, null).catch(() => {});
                } else restartPlan(plan.id);
                setConfirm(null);
              }}
            >
              {confirm === 'stop' ? 'Stop the plan' : 'Start again'}
            </button>
            <button className="btn" onClick={() => setConfirm(null)}>
              Cancel
            </button>
          </div>
        )}
        {progress && !finished && <ReminderBox plan={plan} />}
        {!signedIn && progress && <p className="small muted">Your progress is saved on this device. Sign in to keep it on all your devices.</p>}
      </header>

      <ol className="plan-days" start={from + 1}>
        {from > 0 && (
          <li className="plan-more">
            <button className="link-button" onClick={() => setShowAll(true)}>
              Show days 1–{from}
            </button>
          </li>
        )}
        {days.map((d, k) => {
          const day = from + k;
          const isDone = done.has(day);
          return (
            <li key={day} ref={day === next ? currentRef : undefined} className={`plan-day${isDone ? ' done' : ''}${day === next && progress ? ' current' : ''}`}>
              <label className="plan-day-check">
                <input
                  type="checkbox"
                  checked={isDone}
                  disabled={!progress}
                  onChange={(e) => setDayDone(plan, day, e.target.checked)}
                  aria-label={`Day ${day + 1} done`}
                />
              </label>
              <div className="plan-day-body">
                <div className="plan-day-head">
                  <span className="plan-day-num">Day {day + 1}</span>
                  {d.title && <span className="plan-day-title">{d.title}</span>}
                </div>
                <div className="plan-steps">
                  {d.steps.map((s, i) => (
                    <button
                      key={i}
                      className={`plan-step${isTicked(progress, day, i) ? ' ticked' : ''}`}
                      onClick={() => {
                        if (!progress) startPlan(plan.id);
                        onOpenStep(plan, day, i);
                      }}
                    >
                      <span className="plan-step-kind">{stepKind(s)}</span> {stepLabel(s)}
                    </button>
                  ))}
                </div>
              </div>
            </li>
          );
        })}
        {to < plan.days.length && (
          <li className="plan-more">
            <button className="link-button" onClick={() => setShowAll(true)}>
              Show all {plan.days.length} days
            </button>
          </li>
        )}
      </ol>
    </div>
  );
}

function ReminderBox({ plan }: { plan: Plan }) {
  const native = nativeReminders();
  const [time, setTime] = useState(() => getReminders()[plan.id] ?? '07:00');
  const [on, setOn] = useState(() => !!getReminders()[plan.id]);
  const [msg, setMsg] = useState<string | null>(null);
  if (!native)
    return (
      <div className="plan-reminder">
        <div className="plan-reminder-row">
          <span className="plan-reminder-label">Reminders</span>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value || '07:00')} aria-label="Reminder time" />
          <button className="btn" onClick={() => downloadCalendar(plan, time)}>
            Add to my calendar
          </button>
        </div>
        <p className="small muted">
          The Ancient Pathfinder app for iPhone and Android can remind you each day. On the website, add the days still to
          do to your calendar instead: one short event a day at this time, with a link back to the plan.
        </p>
      </div>
    );
  const apply = async (nextOn: boolean, t = time) => {
    setMsg(null);
    const ok = await setReminder(plan.id, nextOn ? t : null).catch(() => false);
    if (!ok && nextOn) {
      setOn(false);
      setMsg('Notifications are turned off for Ancient Pathfinder. You can turn them on in your phone’s Settings, then try again.');
    } else setOn(nextOn);
  };
  return (
    <div className="plan-reminder">
      <div className="plan-reminder-row">
        <label className="plan-reminder-label">
          <input type="checkbox" checked={on} onChange={(e) => apply(e.target.checked)} /> Remind me each day at
        </label>
        <input
          type="time"
          value={time}
          onChange={(e) => {
            const t = e.target.value || '07:00';
            setTime(t);
            if (on) apply(true, t);
          }}
          aria-label="Reminder time"
        />
      </div>
      {msg ? <p className="small plan-msg">{msg}</p> : <p className="small muted">Skipped on days you’ve already done some of the plan.</p>}
    </div>
  );
}
