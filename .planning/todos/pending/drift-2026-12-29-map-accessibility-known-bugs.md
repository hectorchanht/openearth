---
created: 2026-12-29
title: "Map: sea labels have no keyboard access, pins are hidden from screen readers, focus is lost on select"
area: drift-audit
severity: medium
source: .planning/audits/drift-2026-12-29.md (D4)
---

## Problem

Sea labels only have a click handler. The svg has `role="img"`, which makes the pin buttons inside presentational. Every select rebuilds the map, so keyboard focus is dropped. Known bugs 12-14, open since 2026-12-21.

## Evidence

- hall.js:254 (role img)
- hall.js:267 (sea label, click only)
- index.html:63,65 (full re-render on select)
- test-a11y.js:140,143,148 (`known`)

## Suggested fix

`role="group"` on the svg, the pin attributes and key handler on sea labels, refocus the same `data-card` after render.
