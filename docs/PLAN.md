# Silsilahku plan

> Draft. Human review required before any merge.

## Open blockers / pending decisions
- Uncommitted work from before this plan sits in the working tree (`FamilyArchiveSummary.vue`, `k/[slug]/index.vue`, `shared/utils/summary.ts`, `tests/summary.test.ts`). It is not part of PHOTO-1; Hendra decides how to commit it.
- Pre-existing (baseline 2026-12-03): `vitest.config.ts` includes `tests/**/*.test.ts`, so `npm test` / `npm run test:coverage` also run `tests/e2e/api.e2e.test.ts`, which fails with ECONNREFUSED when no dev server runs on :3000. Unit results: 45 passed, coverage 100% lines. Proposed fix (separate task, needs Hendra OK): exclude `tests/e2e/**` in `vitest.config.ts`.

## Milestone: PHOTO-1 Selfie + photo compression (branch `feature/RND-photo-selfie-compress`)
Goal: on "Ubah data", a user can take a selfie next to "Pilih foto"; every photo is shrunk and re-encoded in the browser before upload.

| ID | Task | Implementer | Reviewer | Status |
|---|---|---|---|---|
| P1-T1 | Pure resize helper `shared/utils/photo.ts` + `tests/photo.test.ts` (+ server `photo.post.ts` imports the shared 2 MB constant) | arcee | bumblebee | done (1 fix round, re-check pass) |
| P1-T2 | Browser compression `app/utils/compress-photo.ts` + Selfie button and compressed upload in `ubah.vue` | bumblebee | arcee | done (1 fix round, re-check pass) |
| P1-T3 | Optimus verify: lint, tests, coverage, typecheck, build, browser check | optimus | n/a | done 2026-12-03 |

### Review round 1 (2026-12-03)
- P1-T1 accepted fixes: `maxEdge` must be an integer >= 1 (fractional maxEdge let the edge exceed it); non-number tests on all args; server `photo.post.ts` imports `PHOTO_MAX_UPLOAD_BYTES` (one source for 2 MB); JSDoc tags. Not taken: Indonesian RangeError text (never user-facing).
- P1-T2 accepted fixes: `PhotoError` so no browser-native English text reaches users; `role="status"` progress line, `role="alert"` on photo error, focus returns to the starting input; "Hapus foto" disabled while busy; canvas created inside try; check encoded type is JPEG.
- Deferred: pixel cap after decode (needs a measured limit; a 20 MB file could still decode to a very large bitmap on low-memory phones); button width change while busy (cosmetic); unit tests for `compressPhoto` (browser-only; would need a DOM test dependency, and happy-dom has no real canvas; covered by browser check instead).

### Browser check round 0 (headless Chrome 158 over CDP, dev server, seed family, throwaway local member account)
- Both buttons render (mobile 390 px: stacked in the column next to the avatar; desktop: side by side), 48 px tall; selfie input `accept="image/*" capture="user"`; hint text updated.
- Synthetic 4000x3000 JPEG, 11,233,476 bytes, with an injected EXIF APP1 marker -> stored 1024x768 JPEG, 179,441 bytes, no `Exif`/marker bytes. Synthetic image only; real photo sizes to be measured on a phone (P1-T4).
- Transparent 600x400 PNG -> stored JPEG 2,571 bytes, transparent area white (255,255,255).
- Non-image -> 'Format foto tidak didukung…'; 21 MB file -> 'Ukuran foto asli maksimal 20 MB'. Busy texts and disabled inputs observed. No console errors from the app.
### Final verify after fix round 1 (2026-12-03)
- `npm run lint` clean; `npx vitest run --coverage --exclude 'tests/e2e/**'` 8 files / 83 tests passed, all files 100% lines, 98.94% statements, 97.62% branches; `nuxt-verify --no-test --no-coverage`: typecheck 0 errors, build ok.
- Browser re-run: same results as round 0, plus focus returns to the starting input after upload; `role="status"` line present and empty when idle; a raw 2 MB+10 B POST straight to the endpoint gets `413 Ukuran foto maksimal 2 MB` (server limit intact).
- Left as is (theoretical/cosmetic): `bitmap.close()` throwing in `finally`; duplicate busy cue (button label + status line); test for the exact `(2000, 10, 1023.6)` repro. `ubah.vue` is 296/300 lines: the next change to the photo section moves it into `app/components/PersonPhotoEditor.vue`.
- Side effects in the local dev DB only: one member invite + account "Optimus Verify" (example.invalid email), photo uploads and audit entries on one seed person.
| P1-T4 | Real-phone test of selfie (front camera, upload, size) | human | n/a | todo |

## Milestone: ZOOM-1 Photo zoom popup (branch `feature/RND-photo-zoom`)
| ID | Task | Implementer | Reviewer | Status |
|---|---|---|---|---|
| Z-T1 | `PhotoLightbox` (native `<dialog>`) + `PersonPhotoZoom` on the large photo of the person page and Ubah data; `personPhotoUrl` moved to `shared/utils/person-photo.ts` with tests. Photo access unchanged. | arcee | bumblebee | 2 fix rounds; Optimus verify passed 2026-12-03 |

Final verify (2026-12-03): lint clean; 9 files / 87 tests passed, 100% lines; typecheck 0 errors; build ok. Headless Chrome 158 (CDP) on dev server: open/Tutup/Esc/backdrop/focus return OK; click on image keeps it open; no horizontal or vertical scroll at 360x640, 390x844, 1280x900, 1280x700; 3-line caption at 360x640 fits with Tutup visible; dark mode backdrop dark; person without photo and a photo missing on disk (hard reload) show no zoom button; anonymous photo GET 401; no hydration warnings. Not tested: real iOS/Android devices, screen reader. Accepted as is: reverse drag (press backdrop, release on image) closes.

Review round 1 (bumblebee + Optimus browser check, 2026-12-03): behaviour OK (open, Tutup, Esc, backdrop, focus return, no button without photo, anonymous photo GET 401, no hydration warnings). Fix round: image overflows sideways at 390 px and dialog scrolls at 1280x900 (both confirmed in headless Chrome); dark-mode backdrop light; clicks on dialog margins close it; render `<img>` only while open; no zoom button when thumbnail fails; `overscroll-behavior: contain`. Not taken: global scroll lock; green accent in `main.css` (pre-existing, personal project).

Scope note: zoom only on the large photo. Tree/list/picker avatars stay as they are (a tap there navigates or selects).


## Milestone: PUB-1 Public photos and age (branch `feature/RND-public-photos`)
| ID | Task | Implementer | Reviewer | Status |
|---|---|---|---|---|
| PUB-T1 | Photo GET open to anonymous visitors; `hasPhoto` + `photoVersion` (hash of the stored file name) in the public person view; `personPhotoUrl` works for every view, so avatars and zoom show for everyone; upload text, README, e2e updated. Age/birth data unchanged. | bumblebee | arcee | done (1 fix round, re-check pass); Optimus verify passed 2026-12-03 |
| PUB-T2 | Public age (D4): server computes `ageYears` (Jakarta date; age at death for deceased) into the public person view; `ageLabel` works for every view; birth/death dates stay private. | arcee | bumblebee | done (1 fix round: comment only); Optimus verify passed 2026-12-03 |

Review round 1 (arcee): no blockers. Fixed: person page hint still said "…tanggal lahir, foto, dan catatan" (confirmed rendered for anonymous visitor) → "…tanggal lahir dan catatan."; e2e now asserts anonymous person has no `updatedAt`/`bio` and has `hasPhoto`/`photoVersion`, photo GET in [200,404], malformed id 4xx not 401, unknown UUID 404; `age.test.ts` fixture gets `photoVersion: null`. Pre-existing, not taken: `toMarriageView`/`findActivePerson` lack JSDoc.

Final verify (2026-12-03): lint clean; 10 files / 94 unit tests passed, coverage 100% lines (`server/utils/pure`, `shared/utils`); typecheck exit 0; build ok. Dev server (anonymous curl): family payload `detailed: false`, person keys = public fields + `hasPhoto`, `photoVersion`, no private keys; photo GET 200 `image/jpeg` with `Cache-Control: private, max-age=3600` and `X-Robots-Tag: noindex, noimageindex`; no-photo person 404; unknown UUID 404; anonymous photo POST and DELETE 401. e2e: all 3 anonymous photo/privacy tests pass; 5 tests fail because the dev DB is no longer the fresh seed (root person and birth date expectations, then cascading `undefined.id`); not caused by this change, DB not reseeded (would wipe local data). Headless Chrome (fresh profile, 390x844, not logged in): tree avatar and person-page photo load, zoom opens with the full image, no horizontal scroll, private dates not shown, no console errors or hydration warnings. Dev DB: 4 of 5 persons with `photoPath` have no file on disk (404, pre-existing local state). Not tested: real iOS/Android devices, screen reader.

PUB-T2 review (bumblebee): no blockers; `ageYears` matches the old `ageLabel` rules (HEAD comparison), labels unchanged, age shown outside the `detail` gate on tree and person page, anonymous sibling order uses no dates. Fixed: stale "names and links only" comment in `families/[slug]/index.get.ts`. Accepted nits: members' age now comes from the server response time (stale only if a page stays open past a birthday midnight); sibling order can differ between anonymous (birthOrder, name) and members (birthOrder, birthDate, name) when birthOrder is missing (using dates would leak them).

PUB-T2 verify (2026-12-03): lint clean; 105 unit tests passed, coverage 100% lines (`server/utils/pure`, `shared/utils`); typecheck exit 0; build ok. Anonymous family payload: `detailed: false`, keys = public fields + `hasPhoto`, `photoVersion`, `ageYears` (int or null), no private keys; 9 of 52 persons have an age. e2e: the 3 anonymous tests pass (incl. new `ageYears` and no-date assertions); same 5 seed-state failures as PUB-T1. Headless Chrome, fresh profile, 390x844, not logged in: person page shows "Usia N tahun", no dates, hint "Masuk untuk melihat tanggal lahir dan catatan."; tree shows age labels and no dates; photo and zoom still work; no console errors.

- Toolbox note: `nuxt-verify` reports coverage FAIL whenever the e2e file fails (no dev server), even at 100% coverage. Candidate tool option (e.g. exclude `tests/e2e/**`); ties to the existing baseline item above. Needs Hendra OK.

## Decisions log
- **D1 (2026-12-03) Selfie via native camera input.** `<input type="file" accept="image/*" capture="user">` (option A). Chosen over an in-page `getUserMedia` camera (option B) because the app is mobile-first and B would need `Permissions-Policy: camera=(self)`. Desktop falls back to the file picker (no webcam selfie). Accepted by Hendra.
- **D2 (2026-12-03) Client-side compression, no new dependency.** Canvas re-encode: longest edge 1024 px (never upscale), JPEG quality 0.8, white background for transparent images. Re-encoding drops EXIF (GPS). Server keeps its 2 MB limit and type sniffing as a backstop. Server-side resizing (e.g. `sharp`) rejected: native dependency, not needed. Photos are stored on disk (DB keeps the file name only). Existing photos are not re-compressed. Input files over 20 MB are rejected before decoding to limit memory use. Resulting sizes to be measured in P1-T3/T4, not assumed.
- **D3 (2026-12-03) Photos are public (option A, photos only).** Hendra: "make photo and zoom in photo as public access so everyone can see the photo preview". Anyone with the link sees every person's photo (thumbnail and zoom); no login needed. Age, birth/death data and notes stay members-only. Risks accepted by Hendra: (1) photos uploaded before this change were uploaded under the promise "Foto hanya terlihat oleh anggota yang sudah masuk", so they become public without the uploader's consent; (2) photos of living people and children become visible to anyone who has the family URL; (3) photos can be copied or scraped. Mitigations kept: `X-Robots-Tag: noindex` on the photo response, site-wide noindex, EXIF stripped on upload, `Cache-Control: private` (no shared/CDN caching, so a deleted photo is not served from a proxy). Cache-busting uses a hash of the stored file name, not `updatedAt` (keeps edit times private). Rejected for now: per-person consent (option C), safer but needs a schema change. Reversible: re-add `requireMember` in `photo.get.ts` and move `hasPhoto`/`photoVersion` back to the private view.
- **D4 (2026-12-03) Age is public, as whole years only (option A for age).** Hendra: "photos and age make it public". Anonymous visitors see "Usia N tahun" / "Wafat pada usia N tahun" on the tree and person page. The server computes `ageYears` (Asia/Jakarta date, same rule as the existing `ageLabel`) and sends only that number; `birthDate`, `birthPlace`, `deathDate`, `deathPlace` stay members-only. Reason for years-only: a full name plus exact birth date is a common identity-verification pair (bank/KTP checks); age in years meets the request with less exposure. Risks accepted: ages of living people and children become public; birth year is derivable to ±1. If Hendra wants the full birth date public too, that is a separate decision. Reversible: drop `ageYears` from the public view.
