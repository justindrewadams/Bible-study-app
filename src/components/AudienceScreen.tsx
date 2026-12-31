/**
 * The audience window (lib/audience.ts). "#audience" is the window itself: it holds "#audience-view" in a frame
 * exactly the size of the presenter's window, scaled to fit, so lines break in the same places and the writing
 * lands on the same words on any projector.
 */
import { useEffect, useRef, useState } from 'react';
import { AUDIENCE_VIEW_HASH, audienceChannel, type AudienceState } from '../lib/audience';
import { findTranslation } from '../lib/bible';
import type { Stroke } from '../lib/ink';
import { setSharedJourneys } from '../lib/journeys';
import { setSharedLists } from '../lib/lists';
import { showLive } from './LessonInk';
import LessonPage from './LessonPage';

const nothing = () => {};

export default function AudienceScreen() {
  return window.location.hash === AUDIENCE_VIEW_HASH ? <View /> : <Frame />;
}

function Frame() {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [win, setWin] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [full, setFull] = useState(false);
  useEffect(() => {
    document.title = 'Audience screen · Ancient Pathfinder';
    const ch = audienceChannel((m) => {
      if (m.t === 'state') setSize((s) => (s?.w === m.state.width && s.h === m.state.height ? s : { w: m.state.width, h: m.state.height }));
      else if (m.t === 'bye') setSize(null);
    });
    ch.post({ t: 'hello' });
    const onSize = () => setWin({ w: window.innerWidth, h: window.innerHeight });
    const onFull = () => setFull(!!document.fullscreenElement);
    window.addEventListener('resize', onSize);
    document.addEventListener('fullscreenchange', onFull);
    return () => {
      ch.close();
      window.removeEventListener('resize', onSize);
      document.removeEventListener('fullscreenchange', onFull);
    };
  }, []);
  const k = size ? Math.min(win.w / size.w, win.h / size.h) : 1;
  return (
    <div className="audience">
      {size ? (
        <iframe
          title="The lesson"
          src={`${window.location.pathname}${AUDIENCE_VIEW_HASH}`}
          style={{ width: size.w, height: size.h, transform: `translate(${(win.w - size.w * k) / 2}px, ${(win.h - size.h * k) / 2}px) scale(${k})` }}
        />
      ) : (
        <p className="audience-wait">The lesson will show here when you present it.</p>
      )}
      {!full && document.fullscreenEnabled && (
        <button className="btn audience-full" onClick={() => document.documentElement.requestFullscreen().catch(nothing)}>
          Full screen
        </button>
      )}
    </div>
  );
}

function View() {
  const [state, setState] = useState<AudienceState | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const y = useRef(0);
  const lessonPage = () => root.current?.querySelector<HTMLElement>('.lesson-page') ?? null;
  const scroll = () => {
    const page = lessonPage();
    const top = page?.querySelector<HTMLElement>('.ls-layout');
    if (!page || !top) return;
    const start = top.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop;
    page.scrollTo({ top: start + y.current, behavior: 'instant' as ScrollBehavior });
  };
  useEffect(() => {
    const ch = audienceChannel((m) => {
      if (m.t === 'state') {
        setSharedJourneys(m.state.journeys);
        setSharedLists(m.state.lists);
        setState(m.state);
      } else if (m.t === 'ink') setStrokes(m.strokes);
      else if (m.t === 'live') showLive(lessonPage(), m.stroke);
      else if (m.t === 'scroll') {
        y.current = m.y;
        scroll();
      }
    });
    ch.post({ t: 'hello' });
    return () => ch.close();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // verses and pictures arriving change the page's height: stay at the presenter's place
  useEffect(() => scroll(), [state]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!state) return null;
  return (
    <div className="app presenting audience-app" ref={root}>
      <div className="lesson-page-wrap">
        <LessonPage
          lesson={state.lesson}
          translation={findTranslation(state.translation)}
          esvKey=""
          jump={{ d: 0, n: 0 }}
          current={state.current}
          shown
          onIndex={nothing}
          onClose={nothing}
          onOpenRef={nothing}
          onShowPlace={nothing}
          onOpenPage={nothing}
          presenting
          onPresent={nothing}
          signedIn={false}
          isAdmin={false}
          onSaveCopy={async () => {}}
          onRemoved={nothing}
          audience={{ passages: state.passages, stops: state.stops, strokes }}
        />
      </div>
    </div>
  );
}
