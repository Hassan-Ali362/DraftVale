# Submission — DraftVale

| Item | Location / status |
| --- | --- |
| Source code | This repository (`web/`). _GitHub URL: **pending** — add after pushing_ |
| README | [README.md](README.md) |
| Architecture | [ARCHITECTURE.md](ARCHITECTURE.md) |
| AI workflow | [AI_WORKFLOW.md](AI_WORKFLOW.md) |
| Live application | **Pending** — deploy to Vercel, then add the URL here |
| Walkthrough video | **Pending** — see [WALKTHROUGH_URL.txt](WALKTHROUGH_URL.txt); script in [WALKTHROUGH_SCRIPT.md](WALKTHROUGH_SCRIPT.md) |
| Demo accounts | `avery.demo@example.com` (owner), `morgan.demo@example.com` (editor on the sample doc). Password shared privately with the reviewer; seeded by `npm run seed:demo` |
| Screenshots | [docs/screenshots/](docs/screenshots/) — captured from the running app by the Playwright suite |
| Design system | [README.md § Design](README.md#design), [ARCHITECTURE.md § Design system](ARCHITECTURE.md#design-system) |
| Known limitations | [README.md § Known limitations](README.md#known-limitations) |

## Screenshots

| | |
| --- | --- |
| ![Sign in](docs/screenshots/01-login.png) | ![Create account](docs/screenshots/01b-signup.png) |
| ![Dashboard](docs/screenshots/02-dashboard.png) | ![Mobile dashboard](docs/screenshots/09-mobile-dashboard.png) |
| ![Editor](docs/screenshots/03-editor.png) | ![Share dialog](docs/screenshots/04-share-dialog.png) |
| ![Shared with me](docs/screenshots/05-shared-with-me.png) | ![Viewer](docs/screenshots/06-viewer.png) |
| ![Import](docs/screenshots/07-import-dialog.png) | ![Mobile editor](docs/screenshots/11-mobile-editor.png) |

### Before and after the redesign

The first version shipped with a plain shadcn theme (commit `665e942`). The current version follows the approved DraftVale mockups: same features, same tests, new visual system.

| Before | After |
| --- | --- |
| ![Before: dashboard](docs/screenshots/before/02-dashboard.png) | ![After: dashboard](docs/screenshots/02-dashboard.png) |
| ![Before: editor](docs/screenshots/before/03-editor.png) | ![After: editor](docs/screenshots/03-editor.png) |
| ![Before: sign in](docs/screenshots/before/01-login.png) | ![After: sign in](docs/screenshots/01-login.png) |

## Test results

Run locally on 2026-12-15, after the redesign to the approved mockups, against the live Supabase project and a production build (`next build && next start`):

| Check | Result |
| --- | --- |
| `npm run typecheck` | pass |
| `npm run lint` | pass (0 problems) |
| `npm test` (Vitest) | **24 / 24 passed** |
| `npm run verify:rls` (live DB authorization) | **34 / 34 passed** |
| `npm run test:e2e` (Playwright) | **4 / 4 passed** |
| `npm run build` | pass |

E2E coverage: signed-out redirect and API 401 → create → rename → heading/bold/underline/list → reload keeps formatting → share as viewer (unknown email rejected) → second user sees it under *Shared with me*, read-only, viewer API writes return 403 → upgrade to editor → collaborator edits and the owner sees them → revoke → document becomes unavailable and the API returns 404 → Markdown import becomes editable and persists, a PDF is rejected → mobile and tablet layouts have no horizontal overflow → no console errors.

**Not yet verified on the deployed URL.** After deploying, run `E2E_BASE_URL=<url> npm run test:e2e` and update this section.
