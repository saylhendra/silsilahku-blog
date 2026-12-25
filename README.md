# silsilahku-blog

Mobile-first family tree web app (Silsilahku). It records a big family and shows each member with their full name and Islamic nasab name ("… bin/binti …"). Pilot: Keluarga Besar Mbah Priyo.

> Draft MVP. Requires human review before production use.

## Stack

Nuxt 4.6 (Vue 3, Nitro) · PostgreSQL 16 · Drizzle ORM · nuxt-auth-utils (sealed-cookie sessions, scrypt passwords) · zod · Vitest.

## Features

- **Tree**: collapsible descendant tree from the root ancestor, grouped per spouse (multiple marriages supported), generation numbers, name search.
- **Several trees**: an admin can start another tree from anyone already recorded (e.g. the first generation of the father's family), or a separate family from a new root person. Trees started from an existing person share the same people, so nobody is entered twice; each tree has its own link, name, root and gallery. The root can move up when an older ancestor is recorded. Admins can rename a tree (its link stays the same) and delete it: a tree that shares people leaves the people in the main tree; a separate family can only be deleted while nobody but its root is recorded.
- **Remembers your family**: the home page opens the tree this browser opened last (its link name in `localStorage`, nothing personal). "Ganti keluarga" shows the list again.
- **Link someone already recorded**: when adding a spouse, child or parent, choose "Sudah tercatat" to search every family you can edit instead of entering the person again. If that person belongs to a separate family, the two families share one set of people from then on (admins can still edit everything; members need access to both people). Each tree keeps its own link, name, root, gallery and member access. A parent that is already recorded is never replaced.
- **Nasab**: computed from the biological father: `Fatimah binti Ahmad bin Hasan …`. It is never stored, so correcting a father's name updates every descendant.
- **Person page**: nasab chain, parents, spouses and children per union, full and half siblings, Alm./Almh. marker.
- **Privacy** (enforced on the server): anonymous visitors see names, family links, photos and age (in years). Logged-in members also see exact birth/death dates and places, and notes, but only for people in the trees they have access to. Search engines are told not to index (`noindex`, `robots.txt`).
- **Photos**: up to 5 photos per person (profile photo + 4 extra) and a family gallery of up to 50, with a swipeable lightbox. Several photos can be picked at once; they are compressed in the browser and uploaded one by one; the server rejects uploads that still carry EXIF/XMP metadata. A visitor's browser keeps viewed photos for 30 days (never shared caches), and the lightbox loads the next and previous photo ahead.
- **Access per tree**: an invite gives a member access to one tree; an admin can add or remove trees per member on the Admin page. Members add and edit people, spouses and photos only in their own trees, and cannot link in (or cut off) people from outside them. Someone shown in two trees, such as a son-in-law, can be edited from both.
- **Editing**: admins have access to every tree. Only admins can delete and invite. Registration is invite-only (single-use links). Every change goes to an audit log, visible on the Admin page.
- **Data rules**: father must be male, mother female, same family; no ancestry loops; death data requires "sudah wafat"; a gender change is blocked once the person is a parent or spouse.

## Local development

```sh
cp .env.example .env            # then fill in values (DEV_DB_PASSWORD, NUXT_DATABASE_URL, NUXT_APP_SECRET)
docker compose -f docker-compose.dev.yml up -d --wait   # Postgres on 127.0.0.1:54329
npm install
npm run db:migrate
npm run db:seed                 # demo family with invented names at /k/keluarga-contoh
npm run invite:create -- --role admin --note "Dev admin"   # open the printed link to register
npm run dev                     # http://localhost:3000
```

## Checks

```sh
npm run lint           # ESLint (@nuxt/eslint, stylistic)
npm test               # unit tests (nasab, tree, expansion, validation, server helpers)
npm run test:coverage  # coverage gate 80% on shared/ and server/utils/pure/
npm run typecheck
npm run build
npm run test:e2e       # API e2e: needs `npm run db:seed` + `npm run dev`; localhost only
```

Notes:
- The register endpoint allows 10 attempts per IP per hour (in memory). Restart the dev server if repeated e2e runs hit 429.
- Production sends a Content-Security-Policy header; the dev server does not (HMR needs it off).
- `vite` is pinned to 8.3.8 via `overrides`: Vite 8.4.0 pulls Rolldown 1.3, which breaks the Nuxt 4.6.4 build.

## API (v1)

| Method | Path | Access |
|---|---|---|
| GET | `/api/health` | public |
| GET | `/api/v1/families` (name, number of people, and name and photo of the ancestor) | public |
| POST | `/api/v1/families` (`name` + `rootPersonId` of an existing person, or `name` + `root` for a new family; 409 when the link or root is taken) | admin |
| PATCH | `/api/v1/families/:slug` (`name` and/or `rootPersonId`; the link stays the same) | admin |
| DELETE | `/api/v1/families/:slug` (409 while it has gallery photos, other people of its own, or trees that share its people) | admin |
| GET | `/api/v1/families/:slug` | public (detail fields only for people in the caller's trees) |
| GET | `/api/v1/families/:slug/search?q=&limit=&cursor=` | public, cursor pagination |
| POST | `/api/v1/families/:slug/persons` (optional `spouseOfId`; optional `childOfId` records the new person as father/mother of that person, 409 when the slot is taken) | member |
| POST | `/api/v1/families/:slug/links` (`personId` + `spouseOfId`, `childOfId`, `fatherId` and/or `motherId`: link someone already recorded, also from another family; 409 when a parent slot is taken) | member |
| GET | `/api/v1/people?q=&gender=` (name search over every family the caller can edit, first 20) | member |
| PATCH | `/api/v1/persons/:id` | member |
| DELETE | `/api/v1/persons/:id` | admin (soft delete) |
| GET | `/api/v1/persons/:id/photo` | public (`noindex`) |
| POST/DELETE | `/api/v1/persons/:id/photo` | member |
| GET | `/api/v1/persons/:id/photos` (extra photo ids; max 4, the main photo is 1 of 5) | public |
| POST | `/api/v1/persons/:id/photos` (multipart `photo`; 409 when 4 extras exist) | member |
| GET | `/api/v1/families/:slug/photos` (family gallery ids, max 50) | public |
| POST | `/api/v1/families/:slug/photos` (multipart `photo`; 409 when the gallery has 50) | member |
| GET | `/api/v1/photos/:id` | public (`noindex`) |
| DELETE | `/api/v1/photos/:id` | member |
| POST | `/api/v1/marriages` · PATCH `/api/v1/marriages/:id` | member |
| DELETE | `/api/v1/marriages/:id` | admin |
| POST | `/api/v1/auth/login` · `/logout` · `/register` | public (rate-limited) |
| GET | `/api/v1/admin/members` (member accounts and their trees) · PUT `/api/v1/admin/members/:id/families` (`familyIds`: the full list) | admin |
| GET/POST | `/api/v1/admin/invites` (`familyId` is required for a member invite) · GET `/api/v1/admin/audit` | admin |

"member" means a member with access to the tree or person; others get 403.

State-changing requests must come from the same origin (Origin/Referer check) in addition to the SameSite=Lax cookie.

## Deploy

See [DEPLOY.md](DEPLOY.md).
