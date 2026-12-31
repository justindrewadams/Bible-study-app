/**
 * The audience screen: a second window for the projector or TV that shows the lesson and what is written on it,
 * without any of the presenter's controls. Both windows are on the same computer and talk over a
 * BroadcastChannel, so nothing goes over the internet. Bible text passes between them in memory only.
 */
import { Capacitor } from '@capacitor/core';
import type { Stroke } from './ink';
import type { Journey } from './journeys';
import type { OpenLesson } from './lessons';
import type { StudyList } from './lists';

export interface AudienceState {
  lesson: OpenLesson;
  /** the journeys and lists its steps use (your own aren't loaded in the audience window) */
  journeys: Journey[];
  lists: StudyList[];
  translation: string;
  current: number;
  stops: Record<number, number>;
  /** the verses as the presenter sees them */
  passages: Record<string, unknown>;
  /** the presenter's window: the audience sees the same layout, scaled to fit */
  width: number;
  height: number;
}

export type AudienceMessage =
  | { t: 'hello' }
  | { t: 'state'; state: AudienceState }
  | { t: 'ink'; strokes: Stroke[] }
  /** the stroke being drawn right now */
  | { t: 'live'; stroke: Stroke | null }
  /** scrolled to, in pixels from the top of the lesson's steps */
  | { t: 'scroll'; y: number }
  | { t: 'bye' };

export const AUDIENCE_HASH = '#audience';
export const AUDIENCE_VIEW_HASH = '#audience-view';

export function audienceChannel(on: (m: AudienceMessage) => void) {
  if (!('BroadcastChannel' in window)) return { post: (_: AudienceMessage) => {}, close: () => {} };
  const ch = new BroadcastChannel('lesson-audience');
  ch.onmessage = (e) => on(e.data as AudienceMessage);
  return { post: (m: AudienceMessage) => ch.postMessage(m), close: () => ch.close() };
}

let win: Window | null = null;
export const audienceOpen = () => !!win && !win.closed;

/** A computer (with a mouse, trackpad or pen): phones, tablets and the apps can't put a second window on the projector. */
export const canOpenAudience = () =>
  'BroadcastChannel' in window && !Capacitor.isNativePlatform() && !!window.matchMedia?.('(any-pointer: fine)').matches && !isTablet();

const isTablet = () => /iPad|iPhone|Android/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);

/** Opens the audience window (or brings it to the front). False if the browser blocked it. */
export function openAudience(): boolean {
  if (audienceOpen()) {
    win!.focus();
    return true;
  }
  win = window.open(`${window.location.pathname}${AUDIENCE_HASH}`, 'lesson-audience', 'popup,width=1280,height=720');
  return !!win;
}

export function closeAudience() {
  if (audienceOpen()) win!.close();
  win = null;
}
