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

## Pending decision: public age and photos (asked 2026-12-03)
Hendra asked to show age and photos to anonymous visitors. Today the server sends birth data and photos only to logged-in members, and the upload screen promises "Foto hanya terlihat oleh anggota yang sudah masuk". Options presented to Hendra (A fully public / B adults and deceased only / C per-person consent / D family toggle); waiting for his choice. Nothing changed yet.

## Decisions log
- **D1 (2026-12-03) Selfie via native camera input.** `<input type="file" accept="image/*" capture="user">` (option A). Chosen over an in-page `getUserMedia` camera (option B) because the app is mobile-first and B would need `Permissions-Policy: camera=(self)`. Desktop falls back to the file picker (no webcam selfie). Accepted by Hendra.
- **D2 (2026-12-03) Client-side compression, no new dependency.** Canvas re-encode: longest edge 1024 px (never upscale), JPEG quality 0.8, white background for transparent images. Re-encoding drops EXIF (GPS). Server keeps its 2 MB limit and type sniffing as a backstop. Server-side resizing (e.g. `sharp`) rejected: native dependency, not needed. Photos are stored on disk (DB keeps the file name only). Existing photos are not re-compressed. Input files over 20 MB are rejected before decoding to limit memory use. Resulting sizes to be measured in P1-T3/T4, not assumed.
