---
created: 2026-12-29
title: "END GOAL, ROADMAP and STATUS are empty in the HTML until the script runs"
area: drift-audit
severity: medium
source: .planning/audits/drift-2026-12-29.md (D7)
---

## Problem

README calls index.html the founding record, but all 14 `data-i` elements are blank without JS, or if the script throws before `setLang()` fills them. `<noscript>` covers the hall only. Known bug 10, open since 2026-12-14.

## Evidence

- README.en.md:11
- index.html:43,45-48
- index.html:44 (`<noscript>`)
- test-copy.js:30 (`known`)

## Suggested fix

Write the EN text into the HTML, as the `data-h` hall headings already do.
