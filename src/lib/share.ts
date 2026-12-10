/**
 * Sharing a link to something in the app: a verse, a place, a person, a nation, a period, a journey, a list,
 * a Jerusalem spot, a study plan or a Bible map. In the iPhone and Android apps this opens the phone's own share sheet;
 * in a browser that has one (most phones), the browser's; otherwise the link is copied.
 *
 * Links are ordinary ancientpathfinder.com addresses ("https://ancientpathfinder.com/#person/paul_2479"), so they
 * work for anyone, and open in the app when it's installed (see MOBILE.md, "Links that open the app").
 * The shared text is only a title such as "John 3:16 · Ancient Pathfinder", never Bible wording.
 */
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';

export const SITE = 'https://ancientpathfinder.com/';

export type ShareTarget =
  | { k: 'verse'; osis: string; label: string }
  | { k: 'place'; index: number; name: string }
  | { k: 'person'; slug: string; name: string }
  | { k: 'nation'; id: string; name: string }
  | { k: 'period'; id: string; name: string }
  | { k: 'journey'; id: string; title: string; stop?: number; stopName?: string }
  | { k: 'list'; id: string; title: string; item?: number; itemName?: string }
  | { k: 'spot'; id: string; name: string }
  | { k: 'plan'; id: string; title: string }
  | { k: 'map'; id: string; title: string };

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

/** The address after "#" for a target. */
export function shareRoute(t: ShareTarget): string {
  switch (t.k) {
    case 'verse':
      return `read/${t.osis}`;
    case 'place':
      return `place/${t.index}/${slug(t.name)}`;
    case 'person':
      return `person/${t.slug}`;
    case 'nation':
      return `nations/${t.id}`;
    case 'period':
      return `periods/${t.id}`;
    case 'journey':
      return `journey/${t.id}${t.stop ? `/${t.stop + 1}` : ''}`;
    case 'list':
      return `list/${t.id}${t.item ? `/${t.item + 1}` : ''}`;
    case 'spot':
      return `jerusalem/${t.id}`;
    case 'plan':
      return `plans/${t.id}`;
    case 'map':
      return `maps/${t.id}`;
  }
}

export const shareUrl = (t: ShareTarget) => `${SITE}#${shareRoute(t)}`;

/** "Paphos · Paul's First Missionary Journey" */
export function shareTitle(t: ShareTarget): string {
  switch (t.k) {
    case 'verse':
      return t.label;
    case 'journey':
      return t.stopName ? `${t.stopName} · ${t.title}` : t.title;
    case 'list':
      return t.itemName ? `${t.itemName} · ${t.title}` : t.title;
    case 'plan':
      return `${t.title} (study plan)`;
    case 'map':
      return `${t.title} (Bible map)`;
    case 'place':
    case 'person':
    case 'nation':
    case 'period':
    case 'spot':
      return t.name;
  }
}

/**
 * Shares a link. Returns "shared", "copied" (no share sheet: the link was copied), or "cancelled".
 * Only things the app itself has (built-in journeys, lists and plans) can be shared this way; your own
 * journeys and lists are shared through a class lesson.
 */
export async function shareLink(t: ShareTarget): Promise<'shared' | 'copied' | 'cancelled'> {
  const url = shareUrl(t);
  const title = shareTitle(t);
  const text = `${title} · Ancient Pathfinder`;
  try {
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Share')) {
      await Share.share({ title: text, text, url, dialogTitle: 'Share' });
      return 'shared';
    }
    if (navigator.share) {
      await navigator.share({ title: text, text, url });
      return 'shared';
    }
  } catch (e) {
    // the person closed the share sheet
    if (e instanceof Error && /cancel|abort/i.test(`${e.name} ${e.message}`)) return 'cancelled';
  }
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // very old browsers: a hidden text box
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  return 'copied';
}

/** Can this be shared by link? (Your own journeys, lists and plans live in your account, not at an address.) */
export const shareable = (id: string) => !/^(my|shared)[:-]/.test(id);
