// Build: copy src/ to _site/, fill the includes, stamp the version, write version.json.
// SITE_VERSION is set by CI only (v0.1.N); a local build says "dev".
// Includes (conductor.my-browser@, 2026-12-01): <!--#head--> (stylesheet, link-preview tags),
// <!--#nav-->, <!--#foot-->, and on /behind-the-scenes/ and /how-to-check/ the team, workflow,
// round reports, commit timeline (git log) and the privacy gate record (team/privacy-gate.json).
import { cpSync, rmSync, readdirSync, readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const version = process.env.SITE_VERSION || 'dev';
rmSync('_site', { recursive: true, force: true });
cpSync('src', '_site', { recursive: true });
rmSync('_site/_partials.json');
const P = JSON.parse(readFileSync('src/_partials.json', 'utf8'));
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// A small Markdown subset: headings, lists, paragraphs, `code`, **bold**, [links](url).
function md(text, shift = 2) {
  const inline = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${/^https?:/.test(u) ? u : 'https://github.com/AgentiCCells/AgentiCCells__Site__Whats-My-IP/blob/dev/' + u.replace(/^\.?\//, '')}">${t}</a>`);
  const out = []; let list = null; let para = [];
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } if (list) { out.push(`</${list}>`); list = null; } };
  for (const line of text.split('\n')) {
    let m;
    if (!line.trim()) { flush(); continue; }
    if ((m = line.match(/^(#{1,6})\s+(.*)/))) { flush(); const n = Math.min(6, m[1].length + shift); out.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
    if ((m = line.match(/^\s*(?:[-*]|(\d+)\.)\s+(.*)/))) { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } const t = m[1] ? 'ol' : 'ul'; if (list !== t) { if (list) out.push(`</${list}>`); out.push(`<${t}>`); list = t; } out.push(`<li>${inline(m[2])}</li>`); continue; }
    if (list && /^\s+\S/.test(line)) { out[out.length - 1] = out[out.length - 1].replace(/<\/li>$/, ' ' + inline(line.trim()) + '</li>'); continue; }
    if (list) { out.push(`</${list}>`); list = null; }
    para.push(line.trim());
  }
  flush();
  return out.join('\n');
}

const tryGit = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', env: { ...process.env, TZ: 'UTC' } }); } catch { return ''; } };
const blocks = {
  team: () => {
    const roles = existsSync('team') ? readdirSync('team').filter(r => existsSync(join('team', r, 'ROLE.md'))) : [];
    return '<table><tr><th>Role</th><th>What it does</th><th>Policy</th></tr>' + roles.map(r => {
      const role = readFileSync(join('team', r, 'ROLE.md'), 'utf8').split('\n');
      const name = role[0].replace(/^#\s*/, '');
      const what = role.slice(1).join('\n').trim().split('\n\n')[0];
      return `<tr><td><code>${esc(name)}</code></td><td>${esc(what)}</td><td><a href="https://github.com/AgentiCCells/AgentiCCells__Site__Whats-My-IP/blob/dev/team/${r}/POLICY.md">POLICY.md</a></td></tr>`;
    }).join('') + '</table>';
  },
  workflow: () => existsSync('team/WORKFLOW.md') ? md(readFileSync('team/WORKFLOW.md', 'utf8').replace(/^# .*\n/, ''), 2) : '<p>Not written yet.</p>',
  rounds: () => {
    const dir = 'team/rounds';
    const fs = existsSync(dir) ? readdirSync(dir).filter(f => /^\d+\.md$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)) : [];
    return fs.length ? fs.map(f => `<div class="card">${md(readFileSync(join(dir, f), 'utf8'), 2)}</div>`).join('\n') : '<p>No round reports yet.</p>';
  },
  timeline: () => {
    const log = tryGit('log', '--date=format-local:%Y-%m-%d %H:%M', '--format=%h%x09%ad%x09%H%x09%(trailers:key=Agent,valueonly,separator=%x2C)%x09%s', '-n', '200');
    if (!log.trim()) return '<p>No history available in this build.</p>';
    const sig = full => /\ngpgsig /.test(tryGit('cat-file', 'commit', full)) ? 'signed (signatures checked in release and CI from v0.1.3 on)' : 'unsigned';
    return '<table><tr><th>Commit</th><th>Date (UTC)</th><th>Signature</th><th>Agent</th><th>Subject</th></tr>' + log.trim().split('\n').map(l => {
      const [h, d, g, a, s] = l.split('\t');
      return `<tr><td><a href="https://github.com/AgentiCCells/AgentiCCells__Site__Whats-My-IP/commit/${esc(h)}"><code>${esc(h)}</code></a></td><td>${esc(d)}</td><td>${sig(g)}</td><td>${esc(a || 'none')}</td><td>${esc(s)}</td></tr>`;
    }).join('') + '</table>';
  },
  'privacy-gate': () => {
    if (!existsSync('team/privacy-gate.json')) return '<p>No check recorded yet.</p>';
    const g = JSON.parse(readFileSync('team/privacy-gate.json', 'utf8'));
    let h = `<p>Checked ${esc(g.checked_at)} by ${esc(g.by)} with ${esc(g.browser)}, against ${esc(g.base)}. Result: <strong>${g.pass ? 'pass' : 'fail'}</strong>. Allowed origins: ${g.allowed.map(o => `<code>${esc(o)}</code>`).join(', ')}.</p>`;
    for (const p of g.pages) {
      h += `<h3><code>${esc(p.path)}</code>: ${p.requests.length} request(s), ${p.cookies} cookie(s), ${p.storage_keys} storage key(s)</h3><table><tr><th>Method</th><th>URL</th><th>Type</th><th>Status</th><th>Allowed</th></tr>`;
      h += p.requests.map(r => `<tr><td>${esc(r.method)}</td><td><code>${esc(r.url)}</code></td><td>${esc(r.type)}</td><td>${esc(r.status)}</td><td>${r.allowed ? 'yes' : 'NO'}</td></tr>`).join('') + '</table>';
    }
    return h;
  },
};

for (const f of walk('_site')) {
  if (!/\.(html|js|css|json|md|txt)$/.test(f)) continue;
  let s = readFileSync(f, 'utf8');
  if (f.endsWith('.html')) {
    const title = (s.match(/<title>([^<]+)<\/title>/) || [])[1] || '';
    const desc = (s.match(/<meta name="description" content="([^"]+)"/) || [])[1] || '';
    const path = '/' + f.slice('_site/'.length).replace(/index\.html$/, '');
    const head = [
      '<link rel="stylesheet" href="/style.css">',
      '<link rel="icon" href="data:,">',
      `<meta property="og:type" content="website">`,
      `<meta property="og:site_name" content="What's my IP">`,
      `<meta property="og:title" content="${title}">`,
      `<meta property="og:description" content="${desc}">`,
      `<meta property="og:url" content="${P.origin}${path}">`,
      `<meta property="og:image" content="${P.origin}/og.png">`,
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      `<meta property="og:image:alt" content="What's my IP: your public IP and network, explained plainly. No tracking.">`,
      '<meta name="twitter:card" content="summary_large_image">',
      `<link rel="canonical" href="${P.origin}${path}">`,
    ].join('\n');
    s = s.replace('<!--#head-->', head).replace('<!--#nav-->', P.nav).replace('<!--#foot-->', P.foot);
    s = s.replace(/<!--#([a-z-]+)-->/g, (m, k) => blocks[k] ? blocks[k]() : m);
  }
  s = s.replaceAll('__VERSION__', version);
  writeFileSync(f, s);
}
writeFileSync('_site/version.json', JSON.stringify({ version, commit: process.env.GITHUB_SHA || 'local', built: new Date().toISOString() }, null, 2) + '\n');
writeFileSync('_site/.nojekyll', '');
console.log(`built _site/ (${version})`);
