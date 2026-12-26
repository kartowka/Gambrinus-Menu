---
name: retro
description: Run a post-run engineering retrospective over a completed .scratch/<slug>/ run to surface prioritized fixes to AGENTS.md, skills, lint/test scripts, and stale worktrees.
disable-model-invocation: true
---

# Post-Run Retrospective

Turn friction from a completed `/ai-org` run into permanent improvements across `AGENTS.md`, `.cursor/skills/`, ESLint/test scripts, and local worktree hygiene.

## 1. Gather Evidence

Collect concrete facts before proposing changes:

1. **Scope**: Identify the target run from the current chat or a user-supplied `<slug>` / `.scratch/<slug>/` path.
2. **Artifacts**: Read `.scratch/<slug>/review.md`, `qa.md`, `threat-model.md`, `design.md`, `spec.md`, `issues/*.md`, and `summary.md` when present.
3. **Current standards & checks**: Read `AGENTS.md`, `package.json`, `.eslintrc.js`, and `.cursor/skills/*/SKILL.md` to verify what already exists (never duplicate an existing rule).
4. **Friction signals**: Note every `[BLOCKING]` review/QA finding, repeated fix round, missing automated test or linter rule, broken dev/worktree setup, or stale pointer encountered during the run.

Done when every finding cites an observed artifact, command output, or file path from the run.

## 2. Rank Improvements by Leverage

Group findings into a prioritized list, favoring mechanical enforcement over prose:

- **P0 — Automated checks & tooling**: Missing test scripts, ESLint/CSS/HTML checks, CI gaps, or worktree setup traps.
- **P1 — Rules, skills & pointers**: Missing or conflicting guidance in `AGENTS.md` or `.cursor/skills/`.
- **P2 — Hygiene & follow-up debt**: Deferred polish items, oversized EJS/CSS files to split, or stale `.worktrees/<slug>` directories to prune.

For each item, state:
- **Symptom**: exact failure, review round, or friction observed
- **Permanent fix**: exact file path or check to add/update

Done when every proposed item names a concrete target file or command with no generic advice.

## 3. Gate — Confirm Before Editing

Present the brief retro (**What worked well** + prioritized **P0 / P1 / P2** list) and stop.

Use `AskQuestion` (with `allow_multiple: true`) so the user picks which improvements to apply now, plus a "Keep as notes only" option. Never edit `AGENTS.md`, skills, configs, or remove worktrees before the user selects them.

Done when the user selects which items to apply (or declines edits).

## 4. Apply Approved Fixes

1. Apply only the user-selected edits, keeping each rule concise in its single source of truth (follow `writing-for-agents`).
2. Keep `.scratch/` untracked and verify any modified scripts, lint rules, or skill pointers cleanly.
3. Report the exact files updated and any pruned worktrees.

Done when every selected fix is applied, verified, and summarized to the user.
