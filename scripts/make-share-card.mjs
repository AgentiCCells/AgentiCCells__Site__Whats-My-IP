// Renders the 1200x630 link-preview card to src/og.png with the pre-installed Chromium.
// Fails if the file is 300 KB or more. conductor.my-browser@ (designer role), 2026-12-01.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { statSync } from 'node:fs';
const html = `<!doctype html><html><body style="margin:0;width:1200px;height:630px;background:#fbf7f0;color:#1f1c17;font-family:system-ui,'DejaVu Sans',sans-serif;display:flex;flex-direction:column;justify-content:center;padding:0 90px;box-sizing:border-box">
<div style="font-size:30px;color:#1d5f8a;letter-spacing:.02em">whats-my-ip.agenticcells.site</div>
<div style="font-size:96px;font-weight:700;line-height:1.05;margin:18px 0 26px">What's my IP</div>
<div style="font-size:38px;line-height:1.35;max-width:980px">Your public IP and network, with a plain account of how they are found.</div>
<div style="font-size:30px;margin-top:42px;color:#5f5a52">No tracking · no cookies · no ads · no third-party scripts</div>
<div style="position:absolute;right:90px;bottom:60px;font:600 34px ui-monospace,monospace;color:#1d5f8a;border:3px solid #1d5f8a;border-radius:12px;padding:10px 20px">example: 203.0.113.7</div>
</body></html>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await p.setContent(html);
await p.screenshot({ path: 'src/og.png' });
await b.close();
const kb = statSync('src/og.png').size / 1024;
if (kb >= 300) { console.error(`FAILED: og.png is ${kb.toFixed(0)} KB (limit 300)`); process.exit(1); }
console.log(`OK src/og.png ${kb.toFixed(0)} KB`);
