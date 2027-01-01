---
created: 2026-12-29
title: "Inlined Dawn Analytics is v1.3.0; the canonical module is v1.5.0, and no check here notices"
area: drift-audit
severity: medium
source: .planning/audits/drift-2026-12-29.md (D5)
---

## Problem

The page header says to inline the canonical file byte for byte. Since 2026-12-13 the canonical module sends `duration_s` on `session_end`; this page still sends `duration_bucket`, so its session lengths do not match the fleet standard. The shared chrome has a CI drift check; the analytics module has none, and `test-analytics.js` pins the old field.

## Evidence

- index.html:177 (`$lib_version: '1.3.0'`)
- index.html:345 (`duration_bucket`)
- test-analytics.js:208
- .github/workflows/test.yml:11-13 (chrome check only)
- `node ~/repos/dawn-analytics/scripts/check-inline.mjs index.html` = `FAIL ... stale or edited copy`, exit 1
- dawn-analytics 8b90cfc, e7dc382

## Suggested fix

Re-inline the current module, update the `session_end` test, and run the canonical `check-inline.mjs` in CI the way the chrome check runs.
