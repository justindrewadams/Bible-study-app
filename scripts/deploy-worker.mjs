// Sends one Cloudflare Worker's code to Cloudflare. Run by .github/workflows/workers.yml:
//   node scripts/deploy-worker.mjs <worker name> <file>
// It replaces the code only. Bindings, secrets and variables stay as set in the Cloudflare dashboard, so
// never swap this for `wrangler deploy`: the wrangler.toml files here are for testing and would overwrite them.
// Logs are public: print counts and statuses only, never values.
import { readFile } from 'node:fs/promises';

const [name, file] = process.argv.slice(2);
const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
const base = process.env.CLOUDFLARE_API_BASE || 'https://api.cloudflare.com/client/v4';

function stop(message) {
  console.error(`::error::${message}`);
  process.exit(1);
}

if (!name || !file) stop('Usage: node scripts/deploy-worker.mjs <worker name> <file>');
if (!token) stop('The GitHub secret CLOUDFLARE_API_TOKEN is missing. See accounts/README.md, "Automatic updates".');
if (!/^[0-9a-f]{32}$/i.test(account || '')) {
  stop('The GitHub secret CLOUDFLARE_ACCOUNT_ID is missing or is not a 32-character account ID. See accounts/README.md, "Automatic updates".');
}

const script = `${base}/accounts/${account}/workers/scripts/${name}`;
const call = (path, init = {}) =>
  fetch(script + path, { ...init, headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(60_000) });

async function json(res, doing) {
  const body = await res.json().catch(() => null);
  if (res.ok && body?.success) return body.result;
  const why = (body?.errors || []).map((e) => `${e.code} ${e.message}`).join('; ');
  const hint =
    res.status === 401 || res.status === 403
      ? ' Check that the token has Workers Scripts: Edit for this account and has not expired.'
      : res.status === 404
        ? ' Check the account ID and the Worker name.'
        : '';
  return stop(`${name}: ${doing} failed (${res.status}${why ? `, ${why}` : ''}).${hint}`);
}

const settingNames = async () =>
  ((await json(await call('/settings'), 'reading its settings')).bindings || []).map((b) => `${b.type}:${b.name}`);

const code = await readFile(file, 'utf8');
const before = await settingNames();

const live = await call('/content/v2');
if (live.ok && (await live.text()).includes(code)) {
  console.log(`${name}: already up to date, nothing sent.`);
  process.exit(0);
}

const form = new FormData();
form.append('metadata', new Blob([JSON.stringify({ main_module: 'worker.js' })], { type: 'application/json' }));
form.append('worker.js', new Blob([code], { type: 'application/javascript+module' }), 'worker.js');
await json(await call('/content', { method: 'PUT', body: form }), 'sending the code');

const after = await settingNames();
const lost = before.filter((b) => !after.includes(b));
if (lost.length) {
  stop(`${name}: the code was sent, but ${lost.length} setting(s) are gone. In Cloudflare, open the Worker > Deployments and roll back.`);
}
console.log(`${name}: updated. All ${before.length} settings still in place.`);
