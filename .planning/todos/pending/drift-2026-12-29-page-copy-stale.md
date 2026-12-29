---
created: 2026-12-29
title: "Page copy contradicts the page: 'sections below' has nothing below it; the ROADMAP card has no roadmap"
area: drift-audit
severity: low
source: .planning/audits/drift-2026-12-29.md (D8)
---

## Problem

STATUS ends "The sections below remain the founding record", but STATUS is the last section; the founding record is above it. The ROADMAP card only says "founding brief in preparation" while STATUS lists the next steps (more halls, then Space). The copy tests check counts and names, not these sentences. Both languages are affected.

## Evidence

- index.html:59 (`L.k13`, `L.k4`)
- index.html:45-48 (section order: What it is, END GOAL, ROADMAP, STATUS)

## Suggested fix

Say "above", and move the next steps into the ROADMAP card. The 繁中 copy also mixes Cantonese colloquial with written Chinese (noted in coverage-2026-12-14.md); decide both in one copy pass.
