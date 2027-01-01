---
created: 2026-12-29
title: "Local `main` is 12 commits ahead of `origin/main`: CI has never run the coverage tests"
area: drift-audit
severity: high
source: .planning/audits/drift-2026-12-29.md (D1)
---

## Problem

Eight coverage passes since 2026-12-07 were merged into local `main` only. CI runs 376 checks; the local suite runs 786 and reports 15 known bugs that CI never prints. This already bit once: the README language change (765ea25) landed on origin green and broke a local test, found only on 2026-12-28. The 12-14 audit noted the gap and left it; it grew from 2 commits to 12.

## Evidence

- `git rev-list --left-right --count origin/main...main` = `0 12` (before this audit)
- `node test.js`: `376 passed` at 765ea25 (origin/main), `786 passed, 0 failed, 15 known bugs` at 707e5c4 (main)
- .planning/audits/coverage-2026-12-14.md:32
- .planning/audits/coverage-2026-12-28.md:7

## Suggested fix

Push `main` after `node test.js` and `dawn-publish check` pass. The commits hold tests and `.planning/` only, neither is on the publish allowlist, so the served files do not change. Then make "push" part of each burn's finish step.
