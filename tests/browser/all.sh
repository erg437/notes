#!/usr/bin/env bash
# Runs the whole suite as four parallel processes (one per width/palette) and merges the results.
# Usage: tests/browser/all.sh <base-url> <label>
set -u
cd "$(dirname "$0")"
base="$1"; label="$2"
for i in 0 1 2 3; do node run.mjs --base "$base" --label "$label-c$i" --config "$i" > "results/$label-c$i.log" 2>&1 & done
wait
node merge.mjs "$label"
