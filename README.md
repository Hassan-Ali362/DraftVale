# DraftVale

A focused collaborative document workspace: write rich text in the browser, import Markdown or plain-text files, and share documents with viewer or editor access enforced by Postgres Row Level Security.

| | |
| --- | --- |
| **Live app** | https://draft-vale.vercel.app/login |
| **Repository** | https://github.com/Hassan-Ali362/DraftVale |
| **Demo accounts** | See [SUBMISSION.md](SUBMISSION.md#test-accounts) |
| **Design decisions** | [ARCHITECTURE.md](ARCHITECTURE.md) |

![Editor with the share panel](docs/screenshots/04-share-dialog.png)

## Features

| Area | What works |
| --- | --- |
| **Accounts** | Email/password sign-up with email confirmation, sign-in, sign-out, persistent sessions, protected routes |
| **Documents** | Create, rename, open, delete (owner only), search by title or owner, list and grid views |
| **Editor** | Bold, italic, underline, strikethrough, headings 1–3, bulleted and numbered lists, quotes, undo/redo, keyboard shortcuts |
| **Saving** | Debounced autosave with visible Saved / Saving / Error / Conflict states, retry on failure, Ctrl/⌘+S, unsaved-changes warning |
| **Import** | `.txt`, `.md`, `.markdown` up to 1 MB, becoming a new editable document |
| **Sharing** | Owner invites an existing user by email as **viewer** or **editor**, can change the role or revoke it. Owned and shared documents are shown separately |
| **Responsive** | Desktop, tablet and phone layouts |

## Stack

Next.js 16 (App Router, Route Handlers, Proxy) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui · Tiptap 3 · Zod 4 · Supabase (Postgres, Auth, RLS) · Vitest · Playwright · Vercel

## Local setup

### Prerequisites

- Node.js 20.9 or newer (checked on Node 24) and npm
- A Supabase project (the free tier is enough)

### 1. Install

All commands run from the repository root.

```bash
npm install
```

### 2. Set up the database

1. In the Supabase dashboard, open **SQL Editor** and run `supabase/migrations/0001_init.sql`. The script is safe to run again. It creates the tables, indexes, triggers, helper functions, RLS policies and column grants.
2. Under **Authentication → URL Configuration**, set **Site URL** to `http://localhost:3000` and add `http://localhost:3000/**` to **Redirect URLs**.
3. Keep **Confirm email** enabled (the default).

### 3. Configure environment variables

Copy `.env.example` to `.env.local` and fill it in.

| Variable | Needed by | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | App and Vercel | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | App and Vercel | Anon or publishable key. Public by design; RLS protects the data |
| `SUPABASE_SERVICE_ROLE_KEY` | Local scripts only | Creates confirmed users for seeding and tests. **Never deploy or commit it** |
| `DEMO_PASSWORD` | Local scripts only | Password for the seeded demo accounts (10+ characters) |

The application itself never uses the service-role key.

### 4. Seed demo accounts (optional)

```bash
npm run seed:demo
```

Creates two confirmed accounts and a sample document shared between them.

### 5. Run

```bash
npm run dev
```

Open http://localhost:3000.

## Testing

| Command | What it checks | Needs |
| --- | --- | --- |
| `npm run typecheck` | TypeScript types | Nothing extra |
| `npm run lint` | ESLint | Nothing extra |
| `npm test` | 24 unit tests: import conversion and validation, schemas, permissions, autosave concurrency | Nothing extra |
| `npm run verify:rls` | Authorization attacks against a real database: cross-user reads, viewer writes, self-escalation, ownership takeover, stale writes, revocation | Service-role key |
| `npm run test:e2e` | Two-user browser flow, import, redirects, responsive layouts, console errors | Service-role key, running app |
| `npm run build` | Production build | Public variables |

For the browser tests, install Chromium once with `npx playwright install chromium`. They default to `http://localhost:3000`; set `E2E_BASE_URL` to target another deployment. `verify:rls` and `test:e2e` create temporary users in the configured Supabase project, so point them at a project you can safely write to.

## Deployment

1. Import the repository into Vercel as a Next.js project.
2. Add the two `NEXT_PUBLIC_` variables for Production and Preview. Do not add the service-role key.
3. Deploy.
4. In Supabase, set **Site URL** to the production URL and add `https://<your-domain>/**` to **Redirect URLs**, so confirmation emails return to the app.

One Next.js application and one Supabase project. No Docker or separate backend.

## Supported import formats

| Extension | Handling |
| --- | --- |
| `.md`, `.markdown` | Headings, lists, bold, italic, quotes, code and safe links (http, https, mailto) become editor content. Raw HTML stays as literal text |
| `.txt` | Blank lines separate paragraphs; single newlines become line breaks |

One file at a time, up to 1 MB, valid UTF-8. `.docx` is not supported.

## Known limitations

- **No real-time co-editing.** A save based on an old version is rejected and the editor locks with a "changed elsewhere" notice. Nothing is silently overwritten, but edits are not merged: copy unsaved text before reloading.
- **Closing a tab on a very large document** can drop the last unsent edit, because browsers cap the size of requests made while a page unloads (about 64 KB). The app warns before closing while changes are unsaved.
- **Confirmation emails are rate-limited** by Supabase's built-in sender. Use the demo accounts if sign-up stalls.
- **Sharing needs an existing account.** There are no email invitations.
- **Search runs in the browser** over the 500 most recently updated documents.
- **Delete is permanent.** There is no trash or version history.
