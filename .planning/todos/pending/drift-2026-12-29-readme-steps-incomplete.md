---
created: 2026-12-29
title: "README 'Adding a card' and 'Adding a hall' miss steps the tests require"
area: drift-audit
severity: low
source: .planning/audits/drift-2026-12-29.md (D9)
---

## Problem

The card shape omits `iso`, which test.js requires on every country card and which drives the map highlight; it also omits `short`, `mapLabel` and `approx`, all in use. "Adding a hall" says `node test.js` checks the wiring, but test.js hard-codes `ORDER.length === 2`, so a correct third hall fails until that line is edited, and no step says so.

## Evidence

- README.en.md:35 and README.md:35
- test.js:84 (iso required)
- hall.js:257,265,280,304 (fields in use)
- README.en.md:42 and README.md:42
- test.js:53

## Suggested fix

Add the fields to both READMEs. Drop the fixed hall count from test.js, or name it in the steps.
