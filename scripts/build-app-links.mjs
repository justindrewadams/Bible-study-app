// Writes the two files that tie the iPhone and Android apps to ancientpathfinder.com, so passkeys work
// inside the apps and links to the site open in them (see MOBILE.md). Source: mobile/app-links.json. Run: npm run build:app-links
//   public/.well-known/apple-app-site-association  (Apple: "webcredentials" for passkeys, "applinks" for links)
//   public/.well-known/assetlinks.json             (Android: "get_login_creds" for passkeys, "handle_all_urls" for links)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const cfg = JSON.parse(readFileSync('mobile/app-links.json', 'utf8'));
const team = String(cfg.appleTeamId || '').trim();
if (team && !/^[A-Z0-9]{10}$/.test(team)) throw new Error(`appleTeamId "${team}" should be 10 capital letters/digits`);
const prints = (cfg.androidCertSha256 || []).map((s) => String(s).trim().toUpperCase());
for (const p of prints) {
  if (!/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(p)) throw new Error(`"${p}" isn't a SHA-256 fingerprint (AA:BB:… 32 pairs)`);
}

mkdirSync('public/.well-known', { recursive: true });
const appID = `${team}.${cfg.appId}`;
const apple = {
  // links to the site open in the app when it's installed (lib/applinks.ts sends them to the right page);
  // the support page is a separate page, so it stays in the browser
  applinks: { details: team ? [{ appIDs: [appID], components: [{ '/': '/support/*', exclude: true }, { '/': '/*' }] }] : [] },
  webcredentials: { apps: team ? [appID] : [] },
};
writeFileSync('public/.well-known/apple-app-site-association', JSON.stringify(apple, null, 2) + '\n');
const android = prints.length
  ? [
      {
        relation: ['delegate_permission/common.handle_all_urls', 'delegate_permission/common.get_login_creds'],
        target: { namespace: 'android_app', package_name: cfg.appId, sha256_cert_fingerprints: prints },
      },
    ]
  : [];
writeFileSync('public/.well-known/assetlinks.json', JSON.stringify(android, null, 2) + '\n');
console.log(`wrote public/.well-known (Apple team: ${team || 'not set'}; Android fingerprints: ${prints.length})`);
