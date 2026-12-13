#!/usr/bin/env bash
# Usage: tests/browser/all.sh <base-url> <label>
set -eu
cd "$(dirname "$0")"
base="$1"
label="$2"
[[ "$label" =~ ^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$ ]] || { echo "Invalid results label" >&2; exit 2; }
mkdir -p results
pids=()
for i in 0 1 2 3 4 5; do
  part="$label-c$i"
  rm -f "results/$part.json"
  node run.mjs --base "$base" --label "$part" --config "$i" > "results/$part.log" 2>&1 &
  pids+=("$!")
done
status=0
for pid in "${pids[@]}"; do
  wait "$pid" || status=1
done
node merge.mjs "$label" || status=1
exit "$status"
