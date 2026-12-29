---
created: 2026-12-29
title: "README says unknown URL values fall back safely; `?card=constructor` does not"
area: drift-audit
severity: low
source: .planning/audits/drift-2026-12-29.md (D3)
---

## Problem

`index()` builds a plain `{}`, so `constructor`, `toString` and `__proto__` resolve on `Object.prototype`. The junk id is accepted and written back into the URL, and `links: ["toString"]` passes validation. Also, `atlasProblems` throws when a hall's `cards` is not an array. Known bugs 1-3, open since 2026-12-07.

## Evidence

- README.en.md:23,30
- hall.js:86 (`var byId = {}`)
- hall.js:77,200
- hall.js:168
- test-edges.js:49,76,89,90 (`known`)

## Suggested fix

`Object.create(null)` in `index()`, `Array.isArray` in `atlasProblems`. Flip the four `known` checks.
