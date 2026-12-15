# Submission: DraftVale

| | |
| --- | --- |
| **Live product** | https://draft-vale.vercel.app/login |
| **Repository** | https://github.com/Hassan-Ali362/DraftVale |

## What is included

| Item | Location |
| --- | --- |
| Source code | This repository |
| Setup and run instructions | [README.md](README.md) |
| Architecture note | [ARCHITECTURE.md](ARCHITECTURE.md) |
| AI workflow note | [AI_WORKFLOW.md](AI_WORKFLOW.md) |
| Live product | https://draft-vale.vercel.app/login |
| Walkthrough video URL | In the submission folder |
| Screenshots | [docs/screenshots/](docs/screenshots/) |

## Test accounts

| Role | Email |
| --- | --- |
| Owner | `avery.demo@example.com` |
| Collaborator | `morgan.demo@example.com` |

The password is in the submission folder and is not committed to this public repository.

## Review the sharing flow (about 3 minutes)

Use a normal window for Avery and a private window for Morgan.

1. **Avery:** sign in, create a document, add a heading, bold text and a list. Wait for **Saved**, then reload.
2. **Avery:** choose **Share**, enter Morgan's email, select **Can view**.
3. **Morgan:** sign in and open **Shared with me**. The document is read-only.
4. **Avery:** change Morgan to **Can edit**.
5. **Morgan:** reload, make an edit, wait for **Saved**.
6. **Avery:** reload to see the edit, then remove Morgan's access.
7. **Morgan:** reload. The document is no longer available.
8. **Either account:** choose **Import** and upload a `.md` or `.txt` file.

Changes by another user appear after a reload; there is no live co-editing.

## Status

### Working

- Create, rename, edit, save, reopen and delete documents
- Rich text: bold, italic, underline, strikethrough, headings, bulleted and numbered lists, quotes
- Import of `.txt`, `.md` and `.markdown` into new editable documents
- Sharing with viewer and editor roles, role changes and revocation
- Owned and shared documents shown separately
- Persistence in Postgres with formatting preserved
- Email/password accounts, deployed on Vercel

**Stretch item:** role-based permissions (viewer and editor) beyond basic access.

### Incomplete or not built

- Real-time co-editing and presence
- Comments, version history, trash
- `.docx` import and attachments
- Email invitations for people without an account

### With another 2–4 hours

1. **Keep unsaved work through conflicts and tab closes:** a local draft with a "restore my changes" option. This is the largest remaining data-loss risk.
2. **Invitations by email**, with a uniform response so account existence is not revealed.
3. **Version history**, using the version number already stored on each document.
4. **Rate limiting and a Content-Security-Policy** on the deployment.
5. **`.docx` import**, reusing the existing conversion pipeline.

## Verification

| Check | Result | Run against |
| --- | --- | --- |
| `npm run typecheck` | Pass | Clean install of this source, 2026-12-15 |
| `npm run lint` | Pass | Same |
| `npm test` | 24 / 24 | Same |
| `npm run build` | Pass | Same |
| `npm run verify:rls` | 34 / 34 (recorded during development) | Live Supabase project |
| `npm run test:e2e` | 4 / 4 (recorded during development) | Local production build |
| Live URL, signed out | Login page loads, `/documents` redirects to sign-in, API returns 401 | https://draft-vale.vercel.app |

The end-to-end suite has been run against a local production build, not against the deployed URL.

See [Known limitations](README.md#known-limitations).

## Screenshots

| Dashboard | Editor |
| --- | --- |
| ![Dashboard](docs/screenshots/02-dashboard.png) | ![Editor](docs/screenshots/03-editor.png) |
| **Sharing** | **Read-only viewer** |
| ![Share panel](docs/screenshots/04-share-dialog.png) | ![Viewer](docs/screenshots/06-viewer.png) |
| **Import** | **Mobile editor** |
| ![Import dialog](docs/screenshots/07-import-dialog.png) | ![Mobile editor](docs/screenshots/11-mobile-editor.png) |
