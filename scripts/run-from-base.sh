#!/usr/bin/env bash
# Run the signature and symlink checkers from the BASE copy, so a push cannot weaken the
# checker that judges it. Usage: scripts/run-from-base.sh <base> <head>
# The base must hold both checkers; there is no fallback to the head copy (round 1 finding 1).
# conductor.my-browser@AgentiCCells.dinis, 2026-12-01.
set -euo pipefail
base="$1"; head="${2:-HEAD}"
dir=$(mktemp -d); trap 'rm -rf "$dir"' EXIT
for f in check-signatures.mjs check-symlinks.mjs; do
  git cat-file -e "$base:scripts/$f" 2>/dev/null || { echo "FAILED: base $base has no scripts/$f" >&2; exit 1; }
  git show "$base:scripts/$f" > "$dir/$f"; echo "running $f from base $(git rev-parse --short "$base")"
done
node "$dir/check-signatures.mjs" "$base" "$head"
node "$dir/check-symlinks.mjs" "$base" "$head"
