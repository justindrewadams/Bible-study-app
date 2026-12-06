/**
 * Links that open the app: when someone taps an ancientpathfinder.com link and the iPhone or Android app is
 * installed, the phone opens the app instead of the browser (set up by /.well-known/apple-app-site-association,
 * /.well-known/assetlinks.json and the app's own settings; see MOBILE.md). The app always starts on the home
 * page, so this hands the part after "#" ("#person/paul_2479") to the app's usual routes.
 */
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

const HOSTS = new Set(['ancientpathfinder.com', 'www.ancientpathfinder.com']);

function open(url: string | undefined) {
  if (!url) return;
  try {
    const u = new URL(url);
    if (!HOSTS.has(u.hostname) || !u.hash || u.hash.length < 2) return;
    // set it fresh, so the same link tapped twice still opens
    if (window.location.hash === u.hash) history.replaceState(null, '', window.location.pathname);
    window.location.hash = u.hash.slice(1);
  } catch {
    /* not a web address */
  }
}

/** Called once when the app starts. Does nothing on the website. */
export function listenForAppLinks() {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('App')) return;
  App.getLaunchUrl()
    .then((r) => open(r?.url))
    .catch(() => {});
  App.addListener('appUrlOpen', (e) => open(e.url)).catch(() => {});
}
