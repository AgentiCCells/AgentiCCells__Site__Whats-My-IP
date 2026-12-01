// Control 10: no symbolic links, in the tree of any commit in base..head nor in _site/.
// Written by conductor.my-browser@AgentiCCells.dinis, 2026-12-01 (independent of the Factory's copy,
// which this session could not read). Usage: node check-symlinks.mjs <base> <head>
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const [base, head = 'HEAD'] = process.argv.slice(2);
if (git('rev-parse', '--is-shallow-repository').trim() !== 'false') { console.error('FAILED: shallow clone'); process.exit(1); }
const commits = base ? git('rev-list', `${base}..${head}`).split('\n').filter(Boolean) : [git('rev-parse', head).trim()];
const errors = [];
for (const c of commits) {
  for (const l of git('ls-tree', '-r', c).split('\n')) if (l.startsWith('120000 ')) errors.push(`${c.slice(0, 7)}: symlink ${l.split('\t')[1]}`);
}
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); const s = lstatSync(p); if (s.isSymbolicLink()) { errors.push(`${p}: symlink`); return []; } return s.isDirectory() ? walk(p) : []; });
if (existsSync('_site')) walk('_site');
if (errors.length) { console.error(errors.join('\n')); console.error(`FAILED (${errors.length} symlink(s))`); process.exit(1); }
console.log(`OK (${commits.length} commits and _site/ hold no symlinks)`);
