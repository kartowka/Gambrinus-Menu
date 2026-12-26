---
name: ai-org
description: Run a feature request, redesign brief, or local PRD (.scratch/<slug>/prd.md) through an orchestrated engineering team (Coordinator, Product Manager, UI/UX Designer, Architect, Security, Parallel Developers, QA, Independent Reviewer) using isolated git worktrees.
disable-model-invocation: true
---

# AI Engineering Org Coordinator

Deliver a feature request, bug report, or approved local PRD (`.scratch/<slug>/prd.md`) by coordinating specialized roles through explicit human gates and durable local artifacts under `.scratch/<slug>/`. No external issue trackers are used.

## Operating rules

- **Protect coordinator context**: Delegate codebase exploration, product shaping, UI/UX design, architecture, implementation, QA, and review to subagents (`Task` tool). Keep this session focused on routing, gates, worktree orchestration, and concise reporting.
- **Context pointers over transcripts**: Pass file paths (`.scratch/<slug>/prd.md`, `design.md`, `spec.md`, slice files, worktree paths, commit SHAs) between subagents instead of pasting chat history.
- **Respect skill boundaries**: Invoke only model-invoked discipline skills (`grilling`, `domain-modeling`, `codebase-design`, `research`, `prototype`, `tdd`, `diagnosing-bugs`, `code-review`, `pr`, `security-audit`).
- **Run artifacts**: Store all PRDs, design specs, technical specs, threat models, slices, research notes, reviews, and QA logs in `.scratch/<slug>/` (gitignored; never stage or commit `.scratch/` or `.worktrees/`).

## Role playbooks

Point each subagent at its role file:

- Product Manager: `.cursor/skills/ai-org/roles/product-manager.md`
- UI/UX Designer: `.cursor/skills/ai-org/roles/ui-ux-designer.md`
- Architect: `.cursor/skills/ai-org/roles/architect.md`
- Security: `.cursor/skills/ai-org/roles/security.md`
- Developer: `.cursor/skills/ai-org/roles/developer.md`
- QA: `.cursor/skills/ai-org/roles/qa.md`
- Reviewer: `.cursor/skills/ai-org/roles/reviewer.md`

---

## 1. Intake & Size

Accept either:
- A pasted request, redesign brief, or bug report (assign a short kebab-case `<slug>`, e.g. `mobile-menu-redesign`).
- An existing local PRD path (`.scratch/<slug>/prd.md`, plus companion `.scratch/<slug>/design.md` if present).

Dispatch an `explore` subagent across `Gambrinus-Menu` to locate the current behavior, affected routes/views/models/styles, and any existing constraints from `AGENTS.md`.

Classify run size:

- **`XS`**: Localized bug fix or tiny change, single clear seam (skips Product Manager, UI/UX Designer, Architect, and conditional specialists unless toggled on at Gate 1).
- **`M`**: Multi-file feature, view/CSS overhaul, or admin workflow change (runs Architect + Gate 2; runs Product Manager if requirements are vague; applies active specialist triggers).
- **`L`**: Full redesign, cross-cutting layout + backend/admin overhaul, auth/RBAC change, or MongoDB model change (runs Product Manager when no approved PRD exists, active specialist passes, Architect + Gate 2 + rollback notes).

Identify conditional **specialist triggers** (applied on `M` / `L` runs, editable by the user at Gate 1):

- **`ui-ux`**: Touches public menu/homepage visuals, responsive/mobile layout, RTL/LTR presentation, or admin UX. Adds a UI/UX Designer pass (`.scratch/<slug>/design.md` + optional mockup) before Architect when no approved `design.md` exists.
- **`security`**: Touches auth/login/logout, JWT cookies, RBAC (`src/roles/roles.js`), admin routes (`GET`/`POST`), static file serving, EJS rendering of user input, or MongoDB queries. Adds a Gate 2 Threat Model (`.scratch/<slug>/threat-model.md`) and upgrades Step 6 to a 3-axis review.
- **`qa`**: Touches any rendered EJS view, CSS, client JS, mobile/RTL layout, or admin CRUD flow. Adds runtime & live browser verification (`.scratch/<slug>/qa.md`) in Step 6.

Done when the user's goal, `<slug>`, affected files/surfaces, existing PRD/design status, size (`XS`/`M`/`L`), active specialist triggers (`ui-ux`, `security`, `qa`), and any blocking questions are known.

## 2. Gate 1 — Human Approval

Present a short brief and stop:

- Outcome requested (2–4 sentences)
- Proposed `<slug>` and branch name (`feat/<slug>` or `fix/<slug>`)
- Affected surfaces (public menus/homepage, admin panel, routes/controllers/models, CSS/assets)
- Proposed size (`XS` / `M` / `L`), active specialist triggers (`ui-ux`, `security`, `qa`), and pipeline path
- Blocking questions for the user, if any

Ask which action to take:

- **Accept** (proceed with the pipeline)
- **Clarify** (resolve blocking questions interactively now, then re-present Gate 1)
- **Stop**

Do not create `.scratch/<slug>/`, a branch, or a worktree before acceptance.

Done when the user selects Accept, or Clarify/Stop completes cleanly.

## 3. Initialize Run

1. **Run folder**: Create `.scratch/<slug>/issues/` and `.scratch/<slug>/research/`. Reuse existing `.scratch/<slug>/prd.md` or `.scratch/<slug>/design.md` if already present.
2. **Fast-track `XS`**: Write a concise `.scratch/<slug>/spec.md` and a single `.scratch/<slug>/issues/01-<slug>.md` directly, then jump to Step 5.

Done when `.scratch/<slug>/` is initialized (and `XS` runs have `spec.md` + slice `01`).

## 4. Product, UI/UX, Architect (`M` / `L`) & Gate 2

### Product Manager pass *(vague `M` / `L` without an approved `prd.md`)*

Dispatch a `generalPurpose` subagent pointing at `.cursor/skills/ai-org/roles/product-manager.md` to write `.scratch/<slug>/prd.md` and surface open product questions. Resolve open questions interactively with the user (`grilling` + `domain-modeling`) before moving to UI/UX or Architect.

### UI/UX Designer pass *(when `ui-ux` trigger is active and no approved `design.md` exists)*

Dispatch a `generalPurpose` subagent pointing at `.cursor/skills/ai-org/roles/ui-ux-designer.md` with `.scratch/<slug>/prd.md` (when present) and the exploration context to produce `.scratch/<slug>/design.md` (and an interactive visual preview when layout tradeoffs benefit from visual comparison). Resolve key visual/UX decisions with the user before dispatching the Architect.

### Architect pass

Dispatch a `generalPurpose` subagent with:

- Role playbook path: `.cursor/skills/ai-org/roles/architect.md`
- Goal summary, `.scratch/<slug>/prd.md` (when present), `.scratch/<slug>/design.md` (when present), and size (`M` or `L`)
- Output root: `.scratch/<slug>/`

If the Architect surfaces unresolved design questions requiring engineering judgment, resolve them with the user (`grilling`) before locking the spec.

### Security Threat Model pass *(when `security` trigger is active)*

After Architect produces `.scratch/<slug>/spec.md` and `issues/*.md`, dispatch a `generalPurpose` subagent pointing at `.cursor/skills/ai-org/roles/security.md` (**Mode A**) to write `.scratch/<slug>/threat-model.md`. Fold any `[MUST-HAVE]` controls into `spec.md` and `issues/*.md` before Gate 2 sign-off.

### Gate 2 — Spec, Design & DAG Sign-Off

Present to the user:

- PRD & UI/UX design highlights (if generated)
- Spec summary (route/view/CSS/model changes, testing seams, rollback notes if any)
- `[MUST-HAVE]` threat-model controls (if `security` ran)
- Slice DAG (numbered list: title, `Blocked by`, write scope, what it delivers)

Wait for user approval before launching Developer subagents. Revise `.scratch/<slug>/design.md`, `spec.md`, `threat-model.md`, or `issues/*.md` if requested.

Done when `.scratch/<slug>/spec.md`, active `design.md`/`threat-model.md`, and `.scratch/<slug>/issues/*.md` are approved by the user.

## 5. Worktree Setup & Frontier Execution

### Worktree

Create or reuse an isolated integration worktree off `main` without altering the main checkout (request `required_permissions: ["git_write"]` for `git worktree add`):

```bash
git worktree add .worktrees/<slug> -b <branch> main
```

Where `<branch>` is `feat/<slug>` (or `fix/<slug>`). If `<branch>` already exists, omit `-b`. If `.worktrees/<slug>` already exists, reuse it. Ensure dependencies are available (`npm ci` or symlink/install inside the worktree when `node_modules` is absent so `npm run lint` and server startup work cleanly).

### Parallel frontier loop

Work `.scratch/<slug>/issues/*.md` as a task graph:

1. Find the **frontier**: every slice with `Status: ready-for-agent` whose `Blocked by` slices are all `done`.
2. **Concurrency rule**:
   - When 2+ frontier slices have **non-overlapping file write scopes**, create short-lived slice worktrees off `<branch>`:
     ```bash
     git worktree add .worktrees/<slug>-<NN> -b <branch>-<NN> <branch>
     ```
     and launch their `generalPurpose` Developer subagents **in parallel** (one `Task` call per slice).
   - When frontier slices edit the **same files**, run them sequentially in `.worktrees/<slug>`.
3. Mark each dispatched slice `Status: in-progress` and launch its Developer subagent with:
   - Role playbook path: `.cursor/skills/ai-org/roles/developer.md`
   - Pointers: `.scratch/<slug>/spec.md`, `.scratch/<slug>/issues/<NN>-<slug>.md`, `.scratch/<slug>/design.md` (if present), `.scratch/<slug>/threat-model.md` (if present), `.scratch/<slug>/research/exploration.md` (if present), target worktree path, `<slug>`.
4. When Developer subagent(s) return:
   - Verify reported passing lint/build/test evidence and clean commits on the branch.
   - For each slice worktree `.worktrees/<slug>-<NN>`, merge `<branch>-<NN>` into `<branch>` inside `.worktrees/<slug>`, run `npm run lint` (and any tests) in `.worktrees/<slug>`, then remove the temporary slice worktree and delete `<branch>-<NN>`:
     ```bash
     git -C .worktrees/<slug> merge --no-ff <branch>-<NN>
     git worktree remove .worktrees/<slug>-<NN>
     git branch -d <branch>-<NN>
     ```
   - Mark the slice `Status: done` only when verification is green.
   - If a Developer reports `BLOCKED` or an unresolvable merge/check failure, stop and escalate to the user with the diagnosis.
5. Repeat until every slice in `.scratch/<slug>/issues/` is `done`.

Done when every slice is `done`, all temporary slice worktrees are removed, and `.worktrees/<slug>` passes verification.

## 6. Independent Review & QA Verification

1. **Multi-axis Review** (`.cursor/skills/ai-org/roles/reviewer.md`): Against `.worktrees/<slug>` (`git diff main...HEAD`), spawn fresh parallel subagents (zero shared conversation with Developers; select a distinct high-reasoning model family when available). Keep Axis 1 and Axis 2 as **separate** subagents on any `M`/`L` or multi-file diff (collapse into one reviewer only on `XS` diffs):
   - **Standard run (2 axes)**: Standards & Baseline Security + Spec Fidelity.
   - **Security-triggered run (3 axes)**: Standards & Code Quality + Spec Fidelity + Independent Security (`.cursor/skills/ai-org/roles/security.md` **Mode B**, checking `.scratch/<slug>/threat-model.md`).
   - Append the round verdict (`PASS` or `BLOCK`) and findings to `.scratch/<slug>/review.md`.
2. **Runtime & Browser QA** *(when `qa` trigger is active)*: In parallel with Review, dispatch a `generalPurpose` subagent pointing at `.cursor/skills/ai-org/roles/qa.md` against `.worktrees/<slug>` to verify mobile phone viewports, Hebrew RTL + English + Russian layouts, contrast over `bg_pc.jpg`, admin flows, and console/network cleanliness, appending its `PASS` / `BLOCK` verdict to `.scratch/<slug>/qa.md`.
3. **Fix loop (max 2 rounds)**:
   - On `BLOCK` from any Reviewer axis or QA: dispatch a Developer subagent in `.worktrees/<slug>` with pointers to `.scratch/<slug>/review.md` and/or `.scratch/<slug>/qa.md` to fix all `[BLOCKING]` findings, re-verify, commit, and re-run the blocked Review/QA check(s).
   - If `[BLOCKING]` findings remain after round 2: **stop** and escalate the remaining findings and diff summary to the user.

Done when Review finishes with verdict `PASS` and QA (when active) finishes with verdict `PASS`.

## 7. Deliver & Gate 3

1. **Prepare summary**: Write `.scratch/<slug>/summary.md` shaped by the `pr` skill (concise visual/outcome summary, before/after & QA evidence from `.scratch/<slug>/qa.md`, files changed, and Merge Danger door + blast radius).
2. **Gate 3 — Human Decision**: Present the verified local branch `<branch>`, worktree path `.worktrees/<slug>`, diff stat (`git diff --stat main...HEAD`), review & QA verdict summaries, and screenshots/evidence to the user. Never merge to `main` or push automatically. Offer explicit next steps:
   - **Merge locally into `main`** (and clean up `.worktrees/<slug>`)
   - **Push & open a GitHub PR** (`git -C .worktrees/<slug> push -u origin <branch>` and `gh pr create --base main --title "<conventional title>" --body-file ".scratch/<slug>/summary.md"` — request `["git_write", "full_network"]` only after user confirms)
   - **Keep branch/worktree for manual inspection**
3. After delivery, suggest running `/retro` if the run surfaced any missing checks, rule gaps, or environment friction.

Done when `.scratch/<slug>/summary.md` is written, Gate 3 options and evidence are delivered, and any user-approved merge/PR step completes cleanly.
