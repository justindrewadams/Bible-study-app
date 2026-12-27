/**
 * The plan bar under the reader while you work through a day of a study plan: the day's steps (ticked as you
 * open them), and one button that moves you on: the next chapter, the next step, or, once the day is done,
 * the next day. "‹ Plan" goes back to the plan's page.
 */
import { useEffect, useRef } from 'react';
import type { Plan } from '../data/plans';
import { daysDone, isTicked, nextDay, passageLabel, setDayDone, stepItem, stepLabel, type Progress } from '../lib/plans';

interface Props {
  plan: Plan;
  day: number;
  step: number;
  progress: Progress | undefined;
  /** the chapter on screen */
  at: { book: string; chapter: number };
  onStep: (day: number, step: number) => void;
  onNextChapter: () => void;
  onOpenPlan: () => void;
  onClose: () => void;
}

export default function PlanBar({ plan, day, step, progress, at, onStep, onNextChapter, onOpenPlan, onClose }: Props) {
  const d = plan.days[day];
  // on a phone a long day's steps scroll inside the bar (see styles.css): keep the current one in view
  const stepsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = stepsRef.current;
    const on = box?.querySelector<HTMLElement>('.on');
    if (box && on) box.scrollTop += on.getBoundingClientRect().top - box.getBoundingClientRect().top - 27;
  }, [plan.id, day, step]);
  if (!d) return null;
  const s = d.steps[step];
  const dayDone = daysDone(progress).has(day);
  const following = nextDay(plan, progress);
  const story = stepItem(s);
  const p = story?.passage;
  const moreChapters =
    (s?.k === 'read' && at.book === s.book && at.chapter >= s.from && at.chapter < s.to) ||
    (!!p && at.book === p.book && at.chapter >= p.c1 && at.chapter < p.c2);
  const lastStep = step >= d.steps.length - 1;

  let primary: { label: string; go: () => void } | null = null;
  if (moreChapters) primary = { label: 'Next chapter ›', go: onNextChapter };
  else if (!lastStep) primary = { label: 'Next step ›', go: () => onStep(day, step + 1) };
  else if (!dayDone) primary = { label: 'Day done ✓', go: () => setDayDone(plan, day, true) };
  else if (following < plan.days.length) primary = { label: `Day ${following + 1} ›`, go: () => onStep(following, 0) };

  return (
    <div className="list-panel plan-bar" style={{ '--c': plan.color } as React.CSSProperties} role="region" aria-label="Study plan">
      <div className="lp-head">
        <div className="lp-title">
          <span className="lp-kicker">Plan</span> {plan.title}
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close the plan bar">
          ✕
        </button>
      </div>
      <div className="plan-bar-day">
        <strong>Day {day + 1}</strong> of {plan.days.length}
        {d.title ? ` · ${d.title}` : ''}
        {dayDone && <span className="plan-bar-done"> · done ✓</span>}
      </div>
      {story && (
        <p className="plan-bar-story">
          {p && <strong>Read {passageLabel(p)}</strong>}
          {story.item.place ? ` · ${story.item.place}` : ''}
          {story.item.note ? ` · ${story.item.note}` : ''}
        </p>
      )}
      {d.steps.length > 1 && (
        <div className="plan-bar-steps" ref={stepsRef}>
          {d.steps.map((x, i) => (
            <button
              key={i}
              className={`plan-step small${i === step ? ' on' : ''}${isTicked(progress, day, i) ? ' ticked' : ''}`}
              onClick={() => onStep(day, i)}
              aria-current={i === step ? 'step' : undefined}
            >
              {stepLabel(x)}
            </button>
          ))}
        </div>
      )}
      <div className="plan-bar-tools">
        <button className="btn" onClick={onOpenPlan}>
          ‹ Plan
        </button>
        {d.steps.length === 1 && !story && (
          <span className="plan-bar-now">
            {stepLabel(d.steps[0])}
            {s.k === 'read' && s.to > s.from && at.book === s.book && at.chapter >= s.from && at.chapter <= s.to && (
              <span className="plan-bar-of"> · chapter {at.chapter - s.from + 1} of {s.to - s.from + 1}</span>
            )}
          </span>
        )}
        {primary && (
          <button className="btn primary" onClick={primary.go}>
            {primary.label}
          </button>
        )}
        {!primary && <span className="plan-finished">Plan finished · well done!</span>}
      </div>
    </div>
  );
}
