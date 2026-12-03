# Silsilahku (`silsilahku-blog`)

Mobile-first family tree web app: full names and Islamic nasab names, members-only details and photos. Pilot: Keluarga Besar Mbah Priyo. See `README.md` for stack, features, API and local setup.

> Draft. Nothing here is production-ready. A human reviews every PR before merge.

## Project conventions (from the existing code; follow them)
- Nuxt 4 + Vue 3 + TypeScript, Nitro server routes under `server/api/v1/`, PostgreSQL 16 via Drizzle, zod validation, nuxt-auth-utils sessions.
- Client data via the `useFamily` composable and `$fetch`. This project does not use TanStack Query or Pinia (differs from the Japfa default stack; keep the existing pattern unless a decision says otherwise).
- Pure logic lives in `shared/utils/` or `server/utils/pure/` and is unit-tested in `tests/*.test.ts` (Vitest, node environment). The coverage gate (80% lines/functions/branches/statements) covers only those folders.
- UI text and server error messages are in Indonesian.
- Photos are stored on disk under `runtimeConfig.uploadDir` with a server-chosen random name; the database keeps only the file name. The server checks size (2 MB) and sniffs the image type.
- Security headers in `nuxt.config.ts`: production CSP and `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Do not loosen them without a decision entry.
- Doc comment (JSDoc) on every new function. Files over 300 lines get split. No `console.log` in server code.
- Stdlib-first. No new dependency without a decision entry in `docs/PLAN.md`.

## Data and privacy rules
- Family data (names, dates, places, photos) is personal data. Never put real family data in fixtures, tests, logs or docs; the seed uses invented names.
- Never open or print `.env*` (including `.env.bak-docker`), database URLs, or `NUXT_APP_SECRET`.
- Photos can carry EXIF metadata (GPS location). Uploaded photos must not keep it.

## Agent rules
- Work only on files named in your task. Never edit `docs/`, `CLAUDE.md`, `.claude/`.
- Never fabricate data, names, IDs, or metrics.
- Report format: Files changed / What I did / Commands run with real output / AC checklist (pass/fail with evidence) / Open issues.

## Team rules (optimus / bumblebee / arcee)
- **Product:** Silsilahku, Nuxt 4 family tree app (tree, nasab, person pages, member-only details and photos, invite-only editing with audit log).
- **Plan file:** `docs/PLAN.md` (task board, decisions log). API reference: the API table in `README.md`.
- **Optimus may edit:** `docs/`, `CLAUDE.md`, `.claude/` (only when Hendra asks).
- **Verify commands (optimus re-runs after every report):** `npm run lint`, `npm test`, `npm run test:coverage` (>= 80% on `shared/` and `server/utils/pure/`), `npm run typecheck`, `npm run build`. Toolbox: `nuxt-verify <project-dir>` covers test, coverage, typecheck, build; run `npm run lint` separately.
- **Extra checks:** UI changes are checked in a real browser against `npm run dev` (needs the dev Postgres from `docker-compose.dev.yml` and `npm run db:seed`). Camera/selfie flows need a real phone; say so when not tested. `npm run test:e2e` only against localhost.
- **Constraints to restate in every brief that touches server or data code:**
  - Never open, print, or log `.env*`, secrets, or real family data.
  - Validate every request server-side (zod / existing helpers such as `requireUuidParam`, `requireMember`); no user input in file paths.
  - Keep the security headers (CSP, Permissions-Policy) unchanged unless the brief says otherwise.
  - Keep the existing data pattern (`useFamily` + `$fetch`); no new dependency without a decision entry.
  - UI text in Indonesian; keep existing classes (`btn`, `card`, `field-error`, `small muted`).
- **Extra review checks:** JSDoc on new functions; files under 300 lines; pure logic tested in `tests/`; no EXIF/GPS left in uploaded photos.
- **Git:** branches `feature/RND-<desc>` (or Jira ID). Conventional Commits only when Hendra asks. Never push to `main`, never force-push, never merge.
