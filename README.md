# DraftVale

DraftVale is a calm document workspace: write rich-text documents, import Markdown or text files, and share them with teammates as viewers or editors. Access is enforced by Postgres Row Level Security.

Built for the Ajaia Full Stack Product Engineer assessment (4–6 hour scope).

![Editor](docs/screenshots/03-editor.png)

## Features

| Area | What works |
| --- | --- |
| **Auth** | Email/password sign-up with email confirmation, sign-in, sign-out, persistent sessions, protected routes and redirects |
| **Dashboard** | All documents, My documents, Shared with me, search by title/owner, recent documents, owner and last-edited columns, rename/delete actions, mobile navigation drawer |
| **Editor** | Tiptap editor with bold, italic, underline, strikethrough, headings 1–3, paragraphs, bulleted and numbered lists, quotes, and undo/redo. Toolbar with tooltips and keyboard shortcuts, editable title, owner info |
| **Autosave** | Debounced and serialized; at most one request in flight. Uses optimistic concurrency (409 when stale), shows Saved/Saving/Error/Conflict states, retries automatically, warns before unload, Ctrl/⌘+S saves immediately |
| **Persistence** | Tiptap JSON stored in a `jsonb` column, so formatting survives reloads |
| **Import** | `.txt`, `.md` and `.markdown` files up to 1 MB, by drag-and-drop or file picker. Validates extension, size and UTF-8. Markdown becomes headings, lists, bold, italic, links (http/https/mailto only), quotes and code |
| **Sharing** | Owner shares by exact email as **viewer** or **editor**, changes permissions and revokes access. Shared documents show under "Shared with me" |

## Design

The interface is a single light theme built around paper on a desk. The sidebar and editor background are a warm "felt" surface, documents are cotton-white sheets, and primary controls are dark ink. One colour carries meaning: coral marks the server-confirmed **Saved** state and nothing else. Type is General Sans for the interface and document text, with Geist Mono for figures and keyboard shortcuts. All values come from design tokens in [`src/app/tokens.css`](src/app/tokens.css), and the shadcn variables map onto them in [`src/app/globals.css`](src/app/globals.css). Motion is short (320 ms at most) and uses ease-out curves. Anything that moves animates only transform and opacity: the sheet rises in, the save label crossfades and buttons give press feedback. Everything is turned off under `prefers-reduced-motion`. More detail is in [ARCHITECTURE.md § Design system](ARCHITECTURE.md#design-system).

## Tech stack

Next.js 16 (App Router, Route Handlers, Proxy) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui (Radix) · Lucide · Tiptap 3 · Motion (Framer Motion) · Zod 4 · Supabase (Postgres, Auth, RLS) · Vitest + Testing Library · Playwright · Vercel

## Architecture at a glance

```
Browser (React client components, Tiptap)
   │  fetch JSON
   ▼
Next.js on Vercel ── src/proxy.ts            refreshes the session cookie, optimistic redirects
   ├─ Server Components   read data for the first render
   └─ Route Handlers /api validate (Zod), check auth and role, return precise 401/403/404/409
   │  supabase-js using the *user's* session (anon/publishable key)
   ▼
Supabase Postgres ── RLS policies + SECURITY DEFINER helpers  ← the actual security boundary
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full design.

## Getting started

### Prerequisites
- Node.js 20.9+ (developed on Node 24) and npm
- A Supabase project (the free tier is fine)

### 1. Install
```bash
npm install
```

### 2. Configure Supabase
1. In the Supabase dashboard, open **SQL Editor** and run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql). The script is idempotent. It creates the tables, indexes, triggers, helper functions, RLS policies and column grants.
2. Under **Authentication → URL Configuration**, set **Site URL** to your app's URL. Add `http://localhost:3000/**` and `https://<your-domain>/**` to **Redirect URLs**.
3. Keep **Confirm email** enabled (the default).

### 3. Environment variables
Copy `.env.example` to `.env.local`:

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | app + Vercel | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | app + Vercel | Anon or publishable key (`sb_publishable_…`). Public by design; RLS protects the data. `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is also accepted |
| `SUPABASE_SERVICE_ROLE_KEY` | **local scripts only** | Used by `verify:rls`, `seed:demo` and the E2E tests to create confirmed test users. **Never set it in Vercel or commit it** |
| `DEMO_PASSWORD` | local scripts only | Password for the seeded demo accounts |

The application itself never uses the service-role key.

### 4. Run
```bash
npm run dev          # http://localhost:3000
```

## Scripts and tests

| Command | What it does |
| --- | --- |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (Next.js config) |
| `npm test` | Vitest unit tests: import conversion and validation, schemas, permissions, autosave concurrency |
| `npm run verify:rls` | Runs 34 authorization checks against the **real database**: creates 3 throwaway users, attempts IDOR, viewer writes, self-escalation, ownership takeover and stale writes, checks revocation, then deletes the users |
| `npm run test:e2e` | Playwright against a running app (`E2E_BASE_URL`, default `http://localhost:3000`): the full two-user create → format → reload → share → view → edit → revoke flow, plus import, auth redirects, mobile/tablet layouts and console-error checks. Also refreshes `docs/screenshots/` |
| `npm run seed:demo` | Creates or updates two confirmed demo accounts and a shared sample document |
| `npm run build` | Production build |

Latest results are in [SUBMISSION.md](SUBMISSION.md#test-results).

## Deployment (Vercel)

1. Import the repository in Vercel (framework: Next.js; if the repo root is the parent folder, set the root directory to `web`).
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for Production and Preview. Do not add the service-role key.
3. Deploy, then in Supabase **Authentication → URL Configuration**, set the **Site URL** to the production URL and add `https://<production-domain>/**` to **Redirect URLs**. Sign-up confirmation emails will not return to the app until you do this.
4. Smoke test: sign in with a demo account, create a document, reload, and share it. Optionally run `E2E_BASE_URL=https://<production-domain> npm run test:e2e`.

No Docker, no separate backend: it is one Next.js app plus Supabase.

## Demo accounts

`npm run seed:demo` creates two pre-confirmed accounts:

| Account | Email |
| --- | --- |
| Owner | `avery.demo@example.com` |
| Collaborator (editor on the sample doc) | `morgan.demo@example.com` |

The password comes from `DEMO_PASSWORD` and is shared privately with reviewers rather than committed. Reviewers can also register their own accounts, since email confirmation is real (see the limitations below).

## Supported import formats

| Extension | Handling |
| --- | --- |
| `.md`, `.markdown` | Parsed with `marked`'s lexer and mapped directly to Tiptap JSON. Raw HTML is kept as literal text and never rendered |
| `.txt` | Blank lines separate paragraphs; single newlines become line breaks |

Limits: 1 MB, valid UTF-8, one file at a time. `.docx` is not supported.

## Known limitations

- **No real-time co-editing.** If two editors change the same document at once, the second save gets a 409 conflict. That editor sees a "changed elsewhere" banner and must reload. This means no silent overwrites, but no merging either.
- **Supabase's built-in email sender is rate-limited** (about 2 emails per hour on the free tier) and email templates can't be customized without custom SMTP. Many reviewers signing up at once may hit the limit, so use the demo accounts or configure SMTP.
- A confirmation link opened in a **different browser** confirms the email but can't sign in automatically (PKCE). The user is told to sign in manually.
- Sharing requires the recipient to **already have an account**. There are no email invitations.
- Search filters on the client over the user's 500 most recent documents.
- Markdown tables import as plain rows; images import as their alt text.
- Deleting a document is permanent; there is no trash or version history.
