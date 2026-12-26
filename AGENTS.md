# Gambrinus-Menu Agent Guide

Navigation pointers, product invariants, and local team conventions for agents working in `Gambrinus-Menu`.

## Product invariants

- **Preserve the background**: Keep `src/assets/img/bg_pc.jpg` as the signature restaurant backdrop across public surfaces. Maintain readable text contrast (`>= 4.5:1`) over it using scrims/surfaces rather than removing the photo.
- **Phone-first menu**: Diners primarily scan a QR code on mobile. Optimize public pages for `375px`–`430px` phones first, with `>= 44×44px` touch targets, `>= 16px` form inputs, and zero horizontal overflow.
- **Trilingual with RTL parity**: Public menus serve Hebrew (`src/views/menus/menu-hebrew.ejs`, RTL), English (`menu-english.ejs`, LTR), and Russian (`menu-russian.ejs`, LTR). Every layout and CSS change must work cleanly in both `dir="rtl"` and `dir="ltr"`.
- **Clear, safe admin panel**: Admin screens (`admin_interface.ejs`, `edit_products.ejs`, `edit_product.ejs`, `add_product.ejs`, `edit_homepage.ejs`, `login.ejs`) prioritize task speed, clarity, destructive-action confirmation, and strict authentication/RBAC.

## Stack & runtime gotchas

- **Stack**: Node.js, Express 4, EJS templates (`src/views/`), Mongoose/MongoDB (`src/models/`), JWT cookie auth (`x-access-token`) with `accesscontrol` (`src/roles/roles.js`). Check `package.json` for scripts (`npm run dev`, `npm run lint`, `npm start`).
- **Environment file path**: `src/server.js` loads `dotenv` from `src/.env` (not repo root `.env`) and requires `dbURI` and `JWT_SECRET`.
- **Linting**: `npm run lint` runs ESLint on `src/**/*.js` (single quotes, no semicolons, `ecmaVersion: 2018`; ignores `src/assets/**/*.js`). `package.json` currently has no automated test script (`npm test` exits 1) — verify changes with `npm run lint`, any added tests, and runtime/browser checks.
- **Legacy security debt to watch**:
  - In `src/routes/route.js`, `POST` handlers for `/edit_products`, `/add_product`, `/edit_homepage`, and `/edit_products/:id` historically lacked `allowIfLoggedin` / `grantAccess` middleware (only `GET` enforced it). Enforce auth + RBAC on every admin read and write route touched.
  - `src/server.js` currently mounts `/src` and `/views` via `express.static`; avoid exposing templates or server files when updating static routing.
- **Legacy views**: `src/views/menus/first_version/` holds archived v1 templates — do not route to or edit them unless explicitly asked.

## Team skills & workspace conventions

- **`/ai-org`** (`.cursor/skills/ai-org/SKILL.md`): Orchestrated multi-agent delivery pipeline with explicit human gates, parallel Developer subagents in git worktrees, multi-axis Review, and Browser QA.
- **`/ui-ux`** (`.cursor/skills/ui-ux/SKILL.md`): Standalone UI/UX design partner for specs (`.scratch/<slug>/design.md`), audits, and visual mockups before engineering builds.
- **`/retro`** (`.cursor/skills/retro/SKILL.md`): Post-run retrospective turning review/QA friction into permanent rule, skill, or check upgrades.
- **Run artifacts**: Store all PRDs, design specs, technical specs, slices, research notes, reviews, and QA logs under `.scratch/<slug>/` (gitignored; never commit `.scratch/`).
- **Worktrees**: Isolated integration branches live in `.worktrees/<slug>` off `main` (and short-lived parallel slice worktrees in `.worktrees/<slug>-<NN>`). Never leave dirty state in the main checkout.
