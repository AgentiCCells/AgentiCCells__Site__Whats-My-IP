// Privacy gate (privacy-reviewer.my-browser@AgentiCCells.dinis, 2026-12-01).
// Loads every page of _site/ (or of a live origin given with --live <origin>) in headless Chromium
// and records every network request, cookie and storage key. The only requests allowed are to the
// page's own origin plus origins Dinis has approved (APPROVED below; none yet).
// Writes team/privacy-gate.json (or the file given with --out) and exits 1 if any request goes elsewhere or anything is stored.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, extname } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const APPROVED = []; // origins approved by Dinis, each with the date and quote of the approval
const liveIdx = process.argv.indexOf('--live');
const live = liveIdx > 0 ? process.argv[liveIdx + 1] : null;
const outIdx = process.argv.indexOf('--out');
const out = outIdx > 0 ? process.argv[outIdx + 1] : 'team/privacy-gate.json';
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const pages = walk('_site').filter(f => f.endsWith('index.html')).map(f => '/' + f.slice(6).replace(/index\.html$/, '')).sort();
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
let server, origin = live;
if (!live) {
  server = createServer((req, res) => {
    let p = join('_site', decodeURIComponent(req.url.split('?')[0]));
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
    if (!existsSync(p)) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); res.end(readFileSync(p));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${server.address().port}`;
}
const allowed = [origin, ...APPROVED];
const browser = await chromium.launch();
const result = { by: 'privacy-reviewer.my-browser@AgentiCCells.dinis', checked_at: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
  browser: `headless Chromium ${browser.version()}`, base: live ? live : 'the built site served from a local test server (same-origin URLs shown as paths)',
  allowed: [live ? live : 'this site (same origin)', ...APPROVED], pages: [], pass: true };
for (const path of pages) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const reqs = [];
  page.on('request', r => reqs.push(r));
  await page.goto(origin + path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const entries = [];
  for (const r of reqs) {
    const u = new URL(r.url());
    const ok = u.protocol === 'data:' || allowed.includes(u.origin);
    const resp = await r.response().catch(() => null);
    entries.push({ method: r.method(), url: u.origin === origin && !live ? u.pathname + u.search : r.url(), type: r.resourceType(), status: resp ? resp.status() : 'none', allowed: ok });
    if (!ok) result.pass = false;
  }
  const cookies = (await ctx.cookies()).length;
  const storage = await page.evaluate(() => localStorage.length + sessionStorage.length);
  if (cookies || storage) result.pass = false;
  result.pages.push({ path, requests: entries, cookies, storage_keys: storage });
  await ctx.close();
}
await browser.close();
if (server) server.close();
writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
for (const p of result.pages) console.log(`${p.path}: ${p.requests.length} request(s), ${p.requests.filter(r => !r.allowed).length} not allowed, ${p.cookies} cookies, ${p.storage_keys} storage keys`);
if (!result.pass) { console.error('FAILED: a request left the allowed origins, or something was stored'); process.exit(1); }
console.log('OK (privacy gate)');
