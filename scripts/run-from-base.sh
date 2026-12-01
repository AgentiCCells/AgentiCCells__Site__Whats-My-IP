#!/usr/bin/env bash
# Run the signature and symlink checkers from the BASE copy, so a push cannot weaken the
# checker that judges it. Usage: scripts/run-from-base.sh <base> <head>
# If the base predates the checkers (the commit that adds them), the head copy runs and
# this is printed. conductor.my-browser@AgentiCCells.dinis, 2026-12-01.
set -euo pipefail
base="$1"; head="${2:-HEAD}"
dir=$(mktemp -d); trap 'rm -rf "$dir"' EXIT
for f in check-signatures.mjs check-symlinks.mjs; do
  if git cat-file -e "$base:scripts/$f" 2>/dev/null; then git show "$base:scripts/$f" > "$dir/$f"; echo "running $f from base $(git rev-parse --short "$base")"
  else git show "$head:scripts/$f" > "$dir/$f"; echo "note: base has no $f; running the head copy (first introduction)"; fi
done
node "$dir/check-signatures.mjs" "$base" "$head"
node "$dir/check-symlinks.mjs" "$base" "$head"
