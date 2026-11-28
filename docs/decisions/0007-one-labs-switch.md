# 0007: One Labs switch for experimental features

**Status:** accepted (5.7)

## Decision
Settings has a Labs section with one master switch. Turning Labs on or off turns every experimental feature on or off; the individual switches appear under it only while Labs is on. The master's state is derived from the features (Labs is on when any feature is on), so nothing new is stored.

## Alternatives considered
- **Three separate switches under "In testing"** (before 5.7). Experiments were scattered and easy to leave half on.
- **A stored Labs flag.** Rejected for this run: storage changes are out of scope, and a derived state cannot drift out of sync.

## Consequences
- Experimental tools (Algebra, Reveal working, data plots, Physics, Chemistry), automatic handwriting mode and PDF text selection all sit behind Labs.
