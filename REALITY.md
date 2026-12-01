# REALITY.md: what exists now

- Seeded by the AgentiCCells site factory on 2026-11-19 from AgentiCCells/AgentiCCells__Site__Template@dev.
- Its live state is recorded in requests/2026-11-19__whats-my-ip/status.json in AgentiCCells__Site__Factory.

## As of 2026-12-01 (conductor.my-browser@AgentiCCells.dinis)

- **The site does not show anyone's IP.** No lookup service is called. The home page says so and points to the options paper, docs/ip-lookup-options.md, which waits for Dinis's decision.
- Pages: `/`, `/how-it-works/`, `/how-to-check/`, `/behind-the-scenes/`. Each has link-preview tags and the share card `/og.png` (1200x630, under 300 KB).
- Privacy gate (scripts/privacy-gate.mjs): every page loaded in headless Chromium made only same-origin requests and stored no cookies or storage keys. The record shown on /how-to-check/ (team/privacy-gate.json) is a run against the live site, v0.1.2. From round 2 the gate also runs in scripts/release.sh and in CI.
- Team: seven roles in team/, run as sub-agents of the conductor's session. In round 1 the researcher ran as a separate sub-agent; the conductor did the designer, developer and writer work.
- Signed commits: from commit 3408026 on, each commit is SSH-signed with the conductor's key (public bundle in team/keys.json) and is checked by scripts/check-signatures.mjs against its first parent's keys, run from the base copy in release.sh and CI. From round 2 the checker has no self-keyed bootstrap (a commit whose first parent has no keys fails), and CI takes its base from the live site's version.json rather than from a tag. Symlinks are refused (scripts/check-symlinks.mjs). The seed commit 8985589 is unsigned; it is before the checked range (tag v0.1.1), not exempted by name.
- Not done: the sister site what-am-i-leaking. This session's request to attach that repository (and the Factory repository holding the briefs) was refused, so neither brief has been read here and nothing was built for it.
