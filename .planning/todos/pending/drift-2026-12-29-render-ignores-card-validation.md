---
created: 2026-12-29
title: "README says a failing card 'is not shown'; the map still draws it, and some bad cards blank the hall"
area: drift-audit
severity: medium
source: .planning/audits/drift-2026-12-29.md (D2)
---

## Problem

README rule: "A card that fails its checks is not shown, and the page says so (no silent drops)". `renderMap` never calls `cardProblems`: a hidden card keeps its pin; a null card, a card without `at`, or a link to a card without a name throws. `hallRender()` has no try/catch, so a throw leaves the hall blank with no notice. A `short` label missing its zh also passes validation. Shipped data is clean, so this bites on the next content edit. Known bugs 4-8, open since 2026-12-14, never filed as a todo.

## Evidence

- README.en.md:31
- hall.js:252-287 (renderMap, no validity check)
- hall.js:314 (chip reads the name unchecked)
- hall.js:66 (`short` not validated)
- index.html:63 (hallRender, no try/catch)
- test-render.js:48,56,63,73,98 (`known`)

## Suggested fix

Pass only valid cards to `renderMap`, skip refs to invalid cards, validate `short` when present, wrap the render call. Flip the five `known` checks to `ok`.
