# silsilahku-blog

Mobile-first family tree web app (Silsilahku). It records a big family and shows each member with their full name and Islamic nasab name ("… bin/binti …"). Pilot: Keluarga Besar Mbah Priyo.

> Draft MVP. Requires human review before production use.

## Stack

Nuxt 4.6 (Vue 3, Nitro) · PostgreSQL 16 · Drizzle ORM · nuxt-auth-utils (sealed-cookie sessions, scrypt passwords) · zod · Vitest.

## Features

- **Tree**: collapsible descendant tree from the root ancestor, grouped per spouse (multiple marriages supported), generation numbers, name search.
- **Nasab**: computed from the biological father: `Fatimah binti Ahmad bin Hasan …`. It is never stored, so correcting a father's name updates every descendant.
- **Person page**: nasab chain, parents, spouses and children per union, full and half siblings, Alm./Almh. marker.
- **Privacy** (enforced on the server): anonymous visitors see names, family links, photos and age (in years). Logged-in members also see exact birth/death dates and places, and notes. Search engines are told not to index (`noindex`, `robots.txt`).
- **Photos**: up to 5 photos per person (profile photo + 4 extra) and a family gallery of up to 5, with a swipeable lightbox. Photos are compressed in the browser; the server rejects uploads that still carry EXIF/XMP metadata.
- **Editing**: every logged-in member can add and edit people, spouses and photos. Only admins can delete and invite. Registration is invite-only (single-use links). Every change goes to an audit log, visible on the Admin page.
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
| GET | `/api/v1/families` | public |
| GET | `/api/v1/families/:slug` | public (detail fields only when logged in) |
| GET | `/api/v1/families/:slug/search?q=&limit=&cursor=` | public, cursor pagination |
| POST | `/api/v1/families/:slug/persons` (optional `spouseOfId`; optional `childOfId` records the new person as father/mother of that person, 409 when the slot is taken) | member |
| PATCH | `/api/v1/persons/:id` | member |
| DELETE | `/api/v1/persons/:id` | admin (soft delete) |
| GET | `/api/v1/persons/:id/photo` | public (`noindex`) |
| POST/DELETE | `/api/v1/persons/:id/photo` | member |
| GET | `/api/v1/persons/:id/photos` (extra photo ids; max 4, the main photo is 1 of 5) | public |
| POST | `/api/v1/persons/:id/photos` (multipart `photo`; 409 when 4 extras exist) | member |
| GET | `/api/v1/families/:slug/photos` (family gallery ids, max 5) | public |
| POST | `/api/v1/families/:slug/photos` (multipart `photo`; 409 when the gallery has 5) | member |
| GET | `/api/v1/photos/:id` | public (`noindex`) |
| DELETE | `/api/v1/photos/:id` | member |
| POST | `/api/v1/marriages` · PATCH `/api/v1/marriages/:id` | member |
| DELETE | `/api/v1/marriages/:id` | admin |
| POST | `/api/v1/auth/login` · `/logout` · `/register` | public (rate-limited) |
| GET/POST | `/api/v1/admin/invites` · GET `/api/v1/admin/audit` | admin |

State-changing requests must come from the same origin (Origin/Referer check) in addition to the SameSite=Lax cookie.

## Deploy

See [DEPLOY.md](DEPLOY.md).
