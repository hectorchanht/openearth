---
created: 2026-12-29
title: "The analytics header calls for an opt-out toggle; the page has none"
area: drift-audit
severity: medium
source: .planning/audits/drift-2026-12-29.md (D6)
---

## Problem

The inlined module says "Settings opt-out toggle must call DA.setOptOut(true/false)". Nothing on the page calls it, so Do-Not-Track is the only way to say no. Known bug 9, open since 2026-12-14.

## Evidence

- index.html:103
- test-analytics.js:142 (`known`)

## Suggested fix

Likely one toggle in the shared Dawn chrome footer, not a local copy. Raise it there, then sync.
