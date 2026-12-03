import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The iPhone and Android apps (see MOBILE.md).
 *
 * The apps open the live site, https://ancientpathfinder.com, inside a native app window. That keeps
 * everything that depends on the site's own address working as it does in a browser: the sign-in cookie
 * and passkeys (tied to ancientpathfinder.com), the ESV relay and account service (which only answer
 * that site), and Turnstile. It also means every push to `main` updates the apps too, with no new
 * App Store or Play Store release. `mobile/www` holds only the page shown when there is no connection.
 */
const config: CapacitorConfig = {
  appId: 'com.ancientpathfinder.app',
  appName: 'Ancient Pathfinder',
  webDir: 'mobile/www',
  server: {
    url: 'https://ancientpathfinder.com/',
    // Only these open inside the app; every other link (ESV.org, Wikipedia…) opens in the phone's browser.
    allowNavigation: ['ancientpathfinder.com', 'www.ancientpathfinder.com', 'challenges.cloudflare.com'],
    errorPath: 'offline.html',
  },
  ios: {
    contentInset: 'never',
    backgroundColor: '#ffffff',
  },
  android: {
    backgroundColor: '#ffffff',
  },
};

export default config;
