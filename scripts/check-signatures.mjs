// Every commit in a range must carry a valid SSH signature from an active key in its
// FIRST PARENT's team/keys.json, and the trailers Agent: and Claude-Session:.
// Written by conductor.my-browser@AgentiCCells.dinis, 2026-12-01, to Dinis's instruction of
// 19 Nov 2026 ~01:10 UTC (signed commits). The Factory's build/check-signatures.mjs could not
// be read from this session, so this is an independent version of the same rules:
//   - each commit is checked against the keys in its first parent's team/keys.json;
//   - no commit is exempted by name (there is no exemption list);
//   - a shallow clone is refused (a first parent could be missing);
//   - the caller runs this file from the base copy (see scripts/run-from-base.sh).
// A commit whose first parent has no team/keys.json fails, and so does a root commit: there is
// no self-keyed bootstrap (reviewer finding 1, round 1). The one commit that introduced the keys,
// 3408026, lies before every range checked from release v0.1.2 on, so it is never in a range.
// The base must be an ancestor of the head (no unrelated or rewritten history).
// Usage: node check-signatures.mjs <base> <head>     checks base..head (all commits, merges too)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const tryGit = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
const [base, head = 'HEAD'] = process.argv.slice(2);
if (!base) { console.error('usage: check-signatures.mjs <base> <head>'); process.exit(1); }
if (git('rev-parse', '--is-shallow-repository').trim() !== 'false') { console.error('FAILED: shallow clone; fetch full history (fetch-depth: 0)'); process.exit(1); }
for (const r of [base, head]) if (!tryGit('rev-parse', '--verify', '--quiet', `${r}^{commit}`)) { console.error(`FAILED: unknown commit ${r}`); process.exit(1); }
if (tryGit('merge-base', '--is-ancestor', base, head) === null) { console.error(`FAILED: ${base} is not an ancestor of ${head} (unrelated or rewritten history)`); process.exit(1); }

const commits = git('rev-list', '--reverse', `${base}..${head}`).split('\n').filter(Boolean);
const tmp = mkdtempSync(join(tmpdir(), 'sigcheck-'));
const errors = [];
const notes = [];

function keysAt(rev) {
  const s = tryGit('show', `${rev}:team/keys.json`);
  if (s === null) return null;
  let list;
  try { list = JSON.parse(s).keys.filter((k) => k.status === 'active' && k.bundle && /BEGIN PUBLIC KEY/.test(k.bundle.sign || '')); }
  catch (e) { return { error: e.message }; }
  // The bundle holds the signing key as a PEM public key; ssh-keygen converts it to SSH form.
  for (const k of list) {
    const pem = join(tmp, 'pub.pem'); writeFileSync(pem, k.bundle.sign.trim() + '\n');
    try { k.ssh_signing_key = execFileSync('ssh-keygen', ['-i', '-m', 'PKCS8', '-f', pem], { encoding: 'utf8' }).trim(); }
    catch { return { error: `cannot convert the signing key of ${k.role}` }; }
  }
  return list;
}

function splitCommit(raw) {
  // The signature is the gpgsig header (continuation lines start with one space).
  const lines = raw.split('\n');
  const payload = []; const sig = [];
  let inSig = false, inHeader = true;
  for (const l of lines) {
    if (inHeader && l === '') inHeader = false;
    if (inHeader && l.startsWith('gpgsig ')) { inSig = true; sig.push(l.slice(7)); continue; }
    if (inHeader && inSig && l.startsWith(' ')) { sig.push(l.slice(1)); continue; }
    inSig = false; payload.push(l);
  }
  return { payload: payload.join('\n'), sig: sig.join('\n') };
}

for (const c of commits) {
  const short = c.slice(0, 7);
  const subject = git('log', '-1', '--format=%s', c).trim();
  const tag = `${short} ${subject}`;
  const agents = git('log', '-1', '--format=%(trailers:key=Agent,valueonly)', c).split('\n').map((s) => s.trim()).filter(Boolean);
  const sessions = git('log', '-1', '--format=%(trailers:key=Claude-Session,valueonly)', c).split('\n').map((s) => s.trim()).filter(Boolean);
  if (agents.length !== 1) { errors.push(`${tag}: needs exactly one Agent: trailer`); continue; }
  if (!sessions.length) errors.push(`${tag}: no Claude-Session: trailer`);
  const parent = tryGit('rev-parse', '--verify', '--quiet', `${c}^1`);
  let keys = parent ? keysAt(parent.trim()) : null;
  if (!parent) { errors.push(`${tag}: root commit (no first parent to take keys from)`); continue; }
  if (keys === null) { errors.push(`${tag}: its first parent has no team/keys.json`); continue; }
  if (keys.error) { errors.push(`${tag}: team/keys.json is not JSON (${keys.error})`); continue; }
  const mine = keys.filter((k) => k.role.toLowerCase() === agents[0].toLowerCase());
  if (!mine.length) { errors.push(`${tag}: no active key for ${agents[0]} in its first parent's team/keys.json`); continue; }
  const { payload, sig } = splitCommit(git('cat-file', 'commit', c));
  if (!sig.includes('BEGIN SSH SIGNATURE')) { errors.push(`${tag}: not SSH-signed`); continue; }
  const allowed = join(tmp, 'allowed'); const sigf = join(tmp, 'sig'); const pay = join(tmp, 'payload');
  writeFileSync(allowed, mine.map((k) => `${agents[0]} ${k.ssh_signing_key}`).join('\n') + '\n');
  writeFileSync(sigf, sig + '\n'); writeFileSync(pay, payload);
  try {
    execFileSync('ssh-keygen', ['-Y', 'verify', '-f', allowed, '-I', agents[0], '-n', 'git', '-s', sigf], { input: payload, stdio: ['pipe', 'pipe', 'pipe'] });
  } catch { errors.push(`${tag}: signature does not verify against ${agents[0]}'s active key`); }
}
rmSync(tmp, { recursive: true, force: true });
for (const n of notes) console.log(`note: ${n}`);
if (errors.length) { console.error(errors.join('\n')); console.error(`FAILED (${errors.length} problem(s) in ${commits.length} commits)`); process.exit(1); }
console.log(`OK (${commits.length} commits signed and checked, none exempted)`);
