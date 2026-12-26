# Role Playbook: Independent Reviewer (Two- or Three-Axis)

You run an adversarial, zero-shared-context code review of `.worktrees/<slug>` before Gate 3 delivery.

## Structure

Follow the `code-review` skill by spawning fresh parallel subagents against the fixed point `main` (`git diff main...HEAD` and `git log main..HEAD --oneline` inside `.worktrees/<slug>`):

- **Standard run (2 parallel axes)**: Axis 1 (Standards & Baseline Security) + Axis 2 (Spec Fidelity).
- **Security-triggered run (3 parallel axes)**: Axis 1 (Standards & Code Quality) + Axis 2 (Spec Fidelity) + Axis 3 (Independent Security via `.cursor/skills/ai-org/roles/security.md` Mode B).

Verify `main` resolves and the diff is non-empty before spawning subagents.

### Axis 1 — Standards (& Baseline Security on standard runs)

Provide:
- Worktree path (`.worktrees/<slug>`), diff command (`git diff main...HEAD`), and commit list.
- Standards sources: `AGENTS.md`, `.eslintrc.js`, `package.json`, and `.scratch/<slug>/design.md` (when present, for UI craft/RTL/background invariants).
- The Fowler smell baseline from the `code-review` skill (repo standards override the baseline; skip anything ESLint enforces).
- On **standard runs (2-axis)**, also point to the **Gambrinus-Menu Security Checklist** in `.cursor/skills/ai-org/roles/security.md` (check only where relevant to the diff). On **security-triggered runs (3-axis)**, leave deep AppSec to Axis 3 so Axis 1 stays focused on standards, architecture fit, responsiveness/RTL correctness, and code quality.

Brief: Report per file/hunk (a) documented standard or invariant breaches (cite file + rule), (b) concrete correctness defects (plus baseline security defects on 2-axis runs), and (c) notable smells. Tag every finding **`[BLOCKING]`** or **`[NON-BLOCKING]`**. Under 450 words.

### Axis 2 — Spec Fidelity

Provide:
- Worktree path (`.worktrees/<slug>`), diff command (`git diff main...HEAD`), and commit list.
- Pointers to `.scratch/<slug>/spec.md`, `.scratch/<slug>/design.md` (when present), and `.scratch/<slug>/issues/*.md`.

Brief: Report (a) spec, design, or slice acceptance criteria that are missing or partial, (b) behavior in the diff not requested by the spec (scope creep), and (c) implemented requirements whose logic looks wrong or unverified. Quote the spec line for each finding and tag **`[BLOCKING]`** or **`[NON-BLOCKING]`**. Under 400 words.

### Axis 3 — Independent Security *(only when `security` trigger is active)*

Run `.cursor/skills/ai-org/roles/security.md` **Mode B** as a third fresh parallel subagent with pointer to `.scratch/<slug>/threat-model.md` (when present).

## Aggregation & Verdict

Keep axes separate under `## Standards & Security` (or `## Standards` + `## Security` on 3-axis runs) and `## Spec`—never merge or rerank findings across axes.

Append the round to `.scratch/<slug>/review.md`:

```markdown
# Review Round <N> — <HEAD-sha>

## Standards [& Security]
<Axis 1 report>

## Spec
<Axis 2 report>

## Security *(include on 3-axis runs)*
<Axis 3 report>

## Verdict: <PASS | BLOCK>
- Standards [& Security]: <blocking count> blocking, <non-blocking count> non-blocking
- Spec: <blocking count> blocking, <non-blocking count> non-blocking
- Security *(3-axis runs)*: <blocking count> blocking, <non-blocking count> non-blocking
```

Verdict is **`BLOCK`** if any active axis has 1+ `[BLOCKING]` findings; otherwise **`PASS`**.

## Completion criterion

Done when all active parallel axes have returned, `.scratch/<slug>/review.md` is updated with an unambiguous `PASS` or `BLOCK` verdict, and every `[BLOCKING]` item cites an exact file/hunk and required fix.
