---
created: 2026-12-29
title: "README Files list and 'before any push' rule predate the shared chrome, publishing allowlist and smoke check"
area: drift-audit
severity: low
source: .planning/audits/drift-2026-12-29.md (D10)
---

## Problem

Not listed: `404.html`, `_routes.json`, `functions/_middleware.js`, `dawn-publish.json`, `dawn-chrome.json`, `scripts/dawn-chrome.mjs`, `.smoke/`, and the `test-*.js` files. The rule names only `node test.js`, but CI also fails on chrome drift and on a site file missing from the allowlist. A new top-level site file that follows the README would answer 404. There is no CLAUDE.md or AGENTS.md pointing an agent at these rules.

## Evidence

- README.en.md:10-18 and README.md:10-18
- .github/workflows/test.yml:13
- .github/workflows/dawn-publish.yml:21-22
- _routes.json:6-18
- functions/_middleware.js:1-4

## Suggested fix

List the files, name all three checks, and say which blocks are shared and must not be edited here. A short CLAUDE.md that points at the README is enough.
