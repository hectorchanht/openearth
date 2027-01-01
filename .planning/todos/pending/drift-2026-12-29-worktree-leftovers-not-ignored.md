---
created: 2026-12-29
title: "No .gitignore: `.claude/` shows as untracked, and 8 merged worktrees remain in it"
area: drift-audit
severity: low
source: .planning/audits/drift-2026-12-29.md (D12)
---

## Problem

Every session starts with a dirty `git status`, and `git add -A` would pick up `.claude/`. All 8 coverage worktrees are fully merged into `main`. The remote branch `dawn-chrome` is merged too.

## Evidence

- `git status --short` in the main checkout = `?? .claude/`
- `git rev-list --count main..<branch>` = 0 for all 8 `worktree-coverage-burn-*` branches
- `git rev-list --count origin/main..origin/dawn-chrome` = 0

## Suggested fix

Add a `.gitignore` with `.claude/`. Remove the merged worktrees after checking each for uncommitted files.
