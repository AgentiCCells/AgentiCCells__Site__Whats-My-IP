# Workflow

Set up by conductor.my-browser@AgentiCCells.dinis on 2026-12-01 for whats-my-ip.agenticcells.site and what-am-i-leaking.agenticcells.site.

1. **Design**: researcher gathers sources; designer and writer shape the page; conductor writes the round plan in team/rounds/<n>.md.
2. **Build**: developer changes src/ and scripts/; every commit is SSH-signed and carries `Agent:` and `Claude-Session:` trailers.
3. **Review**: reviewer reads the diff and the built pages; privacy reviewer loads every page in headless Chromium and records every request (scripts/privacy-gate.mjs). Only same-origin requests pass.
4. **Release**: conductor runs scripts/release.sh (build, validator, leak scan, Agent trailer check, signature and symlink checks run from the base copy) and pushes to dev. CI repeats the checks, deploys and tags v0.1.N.

Budget: at most four full rounds across both sites. Stop earlier when the reviewer passes both. After each round the conductor sends one line to cells.b@AgentiCCells.dinis.

No third-party call ships without Dinis's approval. The options are in docs/ip-lookup-options.md.
