---
created: 2026-12-29
title: "Test helpers are copied between files: 4 clones, 33 lines, up from 0"
area: drift-audit
severity: low
source: .planning/audits/drift-2026-12-29.md (D11)
---

## Problem

`origin/main` measures 0 clones; local `main` measures 4, all in tests added by the coverage passes. The fake DOM exists three times and the atlas setup is repeated per file. The copies have started to differ: the one in test-render.js has no nested `textContent`.

## Evidence

- test-edges.js:94-102 = test.js:24-35 (fake DOM)
- test-edges.js:94-98 = test-edges.js:152-156 (fake DOM again)
- test-edges.js:7-15 = test-render.js:7-15 (atlas setup)
- test-a11y.js:5-14 = test-copy.js:5-14 (file and atlas setup)
- test-render.js:18-28 (diverged fake DOM)
- `sweep.js repo .` = `{"clones":4,"duplicatedLines":33,"lines":2697}`

## Suggested fix

One `test-helpers.js` holding the fake DOM from test.js and the atlas loader; every test file requires it. No product module or library is copied in the scanned code.

## Done

2027-01-01: `test-helpers.js` holds the setup; `sweep.js repo .` reports 0 clones.
