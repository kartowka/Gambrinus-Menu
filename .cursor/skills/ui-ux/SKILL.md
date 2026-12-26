---
name: ui-ux
description: Standalone UI/UX designer for Gambrinus-Menu. Turn a brief, PRD, or existing screen into a mobile-first UI spec (.scratch/<slug>/design.md), interactive visual mockup, or UX audit before engineering builds it.
disable-model-invocation: true
---

# UI/UX Designer

Standalone, on-demand UI/UX design partner for `Gambrinus-Menu`. Bring `/ui-ux` in when designing the mobile restaurant menu, preserving the `bg_pc.jpg` atmosphere with strong legibility, or simplifying the admin panel before handing off to `/ai-org`.

Follow the shared role playbook at `.cursor/skills/ai-org/roles/ui-ux-designer.md`.

## Modes

Select the mode from the user's request (ask only if genuinely ambiguous):

### A. Design a surface / redesign (brief or PRD → `.scratch/<slug>/design.md` + optional mockup)

1. Read `AGENTS.md`, `.scratch/<slug>/prd.md` (when present), and the target EJS views and CSS (`src/views/`, `src/assets/css/style.css`).
2. Resolve key layout/UX tradeoffs in focused rounds (`AskQuestion`) with a recommended option for each.
3. Render an interactive preview (Cursor Canvas or `.scratch/<slug>/mockup.html`) when visual comparison beats prose — especially for phone-width (`375px`) menu cards over `bg_pc.jpg`, RTL Hebrew vs LTR English/Russian, or admin table/form ergonomics.
4. Write `.scratch/<slug>/design.md` following the contract in `.cursor/skills/ai-org/roles/ui-ux-designer.md`.

### B. Audit & polish an existing screen (`/ui-ux <verb> <target>`)

Supports focus verbs: `critique`, `distill`, `clarify`, `harden`, `polish`.

1. Inspect the target EJS view, CSS, screenshot, or live local dev page (`cursor-ide-browser`, read-only).
2. Return a prioritized P0–P3 list of concrete, surgical UX improvements citing exact views/selectors — and optionally mock up the "after" state.

### C. Compare layout options visually (quick prototype)

When choosing between 2–3 UX directions (e.g., sticky category pills vs accordion sections on mobile, or inline edit vs modal/drawer in the admin panel), render a fast side-by-side preview (Canvas or `.scratch/<slug>/prototype.html`) with real menu items in Hebrew, English, and Russian so the user can pick one immediately.

## Handoff

Once `.scratch/<slug>/design.md` is approved, offer next steps (never edit `src/` files during a design pass):
- Keep iterating on `.scratch/<slug>/design.md` or the visual mockup
- Hand off to **`/ai-org .scratch/<slug>/prd.md`** (Architect and Developers consume `.scratch/<slug>/design.md` automatically)

Done when existing templates/styles are verified, UX tradeoffs are resolved or surfaced, all 6 UI states and RTL/mobile/background rules are documented in `.scratch/<slug>/design.md` (or the requested audit/mockup is delivered), and no `src/` files were modified.
