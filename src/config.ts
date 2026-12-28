/**
 * Public app settings. Nothing here is secret: the ESV key lives only in the Cloudflare
 * relay (see relay/README.md), never in this repository or the website.
 */

/**
 * Web address of the ESV relay (a Cloudflare Worker), e.g.
 * "https://bible-atlas-esv.yourname.workers.dev". Leave empty until the relay is set up;
 * until then readers can add their own key in Settings, or see the WEB.
 */
export const ESV_RELAY_URL = 'https://bible-atlas-esv.justindrewadams.workers.dev';

/**
 * Offer the NASB 1995, CSB and NKJV (API.Bible, through the relay above). Turn on once the relay has
 * its API_BIBLE_KEY secret and ABIBLE_STORE KV binding (see relay/README.md).
 */
export const APIBIBLE_ENABLED = true;

/**
 * Accounts (sign-in, synced preferences, bookmarks): a separate Cloudflare Worker with a D1 database,
 * at its own address under the app's domain so its sign-in cookie stays first-party (see accounts/README.md).
 * Off until the owner has set it up; while off, nothing about accounts appears in the app.
 * (VITE_ACCOUNTS_URL / VITE_TURNSTILE_SITE_KEY override these when testing on a computer.)
 */
export const ACCOUNTS_URL: string = import.meta.env.VITE_ACCOUNTS_URL || 'https://account.ancientpathfinder.com';
/** Turn on once the account service, its database, Brevo and Turnstile are set up (accounts/README.md). */
const ACCOUNTS_LIVE = true;
export const ACCOUNTS_ENABLED: boolean = ACCOUNTS_LIVE || !!import.meta.env.VITE_ACCOUNTS_URL;

/** Cloudflare Turnstile site key (public, not a secret): the "verify you are human" check on account forms. */
export const TURNSTILE_SITE_KEY: string = import.meta.env.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAGRIH1-lTnR2HV_S';

/** The public contact address (Cloudflare Email Routing forwards it to the owner), shown on the Privacy & terms page.
 *  Also written in public/support/index.html. Empty = not shown. */
export const PRIVACY_CONTACT = 'support@ancientpathfinder.com';

/**
 * Notes and notebooks (accounts Stage 2). Turn on once the account service has been re-pasted with the notes
 * routes and the `notebooks` and `notes` tables exist (accounts/schema.sql). Testing on a computer turns it on.
 */
const NOTES_LIVE = true;
export const NOTES_ENABLED: boolean = ACCOUNTS_ENABLED && (NOTES_LIVE || !!import.meta.env.VITE_ACCOUNTS_URL);

/**
 * Your own journeys and lists (accounts Stage 3). Turn on once the account service has been re-pasted with
 * the "journey"/"list" kinds (no new tables). Testing on a computer turns it on.
 */
const MINE_LIVE = true;
export const MINE_ENABLED: boolean = NOTES_ENABLED && (MINE_LIVE || !!import.meta.env.VITE_ACCOUNTS_URL);

/**
 * Class lessons and share links (accounts Stage 4). Turn on once the account service has been re-pasted and
 * the `shares` table exists (accounts/schema.sql). Testing on a computer turns it on.
 */
const LESSONS_LIVE = true;
export const LESSONS_ENABLED: boolean = MINE_ENABLED && (LESSONS_LIVE || !!import.meta.env.VITE_ACCOUNTS_URL);
