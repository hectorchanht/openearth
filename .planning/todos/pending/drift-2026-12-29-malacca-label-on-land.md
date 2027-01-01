---
created: 2026-12-29
title: "The Strait of Malacca label sits on Sumatra"
area: drift-audit
severity: low
source: .planning/audits/drift-2026-12-29.md (D13)
---

## Problem

The anchor falls inside Indonesia on the 1:110m map. It may have been placed for label fit. Known bug 11, open since 2026-12-21.

## Evidence

- halls/south-east-asia.js:115 (`at: [99.2, 3.4]`)
- test-a11y.js:37 (`known`)

## Suggested fix

Move the anchor onto water, or record that the placement is deliberate and drop the check.
