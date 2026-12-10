/**
 * Runs BEFORE `next build` (wired in as the "prebuild" script in
 * package.json). Rewrites the SW_VERSION line in public/sw.js
 * with an identifier that changes on every deploy, so the service worker's
 * CACHE_NAME/RUNTIME_CACHE change automatically and old cached assets get
 * cleared in the `activate` handler — no manual version bump needed.
 *
 * Version source, in priority order:
 *   1. VERCEL_GIT_COMMIT_SHA — set automatically by Vercel on every deploy
 *      (short 7-char slice used, full SHA is overkill for a cache key).
 *   2. Current timestamp — fallback for local `npm run build` where that
 *      env var isn't set, so local builds still get a fresh cache each time
 *      instead of silently reusing a stale placeholder.
 */
const fs = require("fs");
const path = require("path");

const SW_PATH = path.join(__dirname, "..", "public", "sw.js");

const version = (process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 7) || String(Date.now());

const original = fs.readFileSync(SW_PATH, "utf8");
// Rewrite the SW_VERSION line by pattern rather than a one-time placeholder:
// the old placeholder got replaced in the committed file once, and every
// later build then silently kept that same version (stale caches forever).
const VERSION_LINE = /const SW_VERSION = '[^']*';/;
const updated = original.replace(VERSION_LINE, `const SW_VERSION = '${version}';`);

if (!VERSION_LINE.test(original)) {
  console.warn(`[inject-sw-version] WARNING: no SW_VERSION line found in ${SW_PATH}.`);
} else {
  fs.writeFileSync(SW_PATH, updated, "utf8");
  console.log(`[inject-sw-version] Stamped public/sw.js with version "${version}"`);
}