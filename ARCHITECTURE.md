# Architecture

## Goals and constraints

Build a small but real document product in about 4–6 hours: authentication, rich-text editing with reliable persistence, file import, and sharing with enforced permissions. Deploy it on free tiers. Choose boring, well-supported pieces and put the security boundary where it can't be bypassed.

## System overview

```
┌──────────────────────── Browser ─────────────────────────┐
│ Client components: dashboard, Tiptap editor, dialogs     │
│ Autosaver (debounce, serialize, version)  ImportFile → JSON │
└───────────────┬──────────────────────────────────────────┘
                │ fetch /api/* (JSON)          Supabase Auth (sign-in/up)
┌───────────────▼──────────── Next.js (Vercel) ────────────┐
│ proxy.ts         refresh session cookie, optimistic redirects │
│ Server Components   first render: list docs / load doc    │
│ Route Handlers   Zod validation → getUser() → role check  │
│ lib/documents/data.ts   data-access layer (one place)     │
└───────────────┬──────────────────────────────────────────┘
                │ supabase-js with the USER's JWT (anon/publishable key)
┌───────────────▼──────────── Supabase ────────────────────┐
│ auth.users ──trigger──▶ profiles                          │
│ documents (jsonb content, version)   document_shares      │
│ RLS policies + SECURITY DEFINER helpers + column grants   │
└──────────────────────────────────────────────────────────┘
```

**Why one Next.js app plus Supabase?** The brief rules out a separate server, and Vercel deploys a Next.js app with no extra configuration. Supabase provides Postgres, Auth and RLS in a single free service. Route Handlers give a clear API surface (and an easy place to return good errors) without new infrastructure.

## Frontend structure

```
src/
  app/
    (auth)/login, (auth)/signup     split-screen auth pages (static shell)
    auth/confirm, auth/signout      email-confirmation landing, POST sign-out
    documents/(browse)/             sidebar layout + dashboard (?view=all|mine|shared)
    documents/[id]/                 distraction-free editor (no sidebar), not-found
    api/documents/...               Route Handlers
  components/
    ui/          shadcn/ui primitives (Radix)
    workspace/   app shell, sidebar, avatar
    documents/   dashboard browser, import dialog/dropzone, create hook
    editor/      DocumentEditor, toolbar, save indicator, share dialog
  lib/
    supabase/    browser, server and proxy clients
    documents/   types, Zod schemas, capability map, data-access layer
    import/      markdown/text → Tiptap JSON, file validation
    autosave.ts  framework-free save engine (unit-tested)
  proxy.ts       Next 16 "Proxy" (formerly middleware)
```

- **Cache Components is on** (the scaffold default in Next 16). Everything that reads the session runs inside `<Suspense>`, so the layouts and skeletons prerender as a static shell and the user-specific data streams in.
- Server Components do the first data read (no client-side loading flash for the list or the document). Mutations go through `fetch` to Route Handlers, followed by `router.refresh()`.
- The design system is described in the next section.

## Design system

The interface follows a set of approved mockups (sign-in, sign-up, dashboard and editor, each at desktop and mobile size). Matching them changed layout and styling only. No API, schema, permission rule or data flow changed.

- **Tokens.** [`src/app/tokens.css`](src/app/tokens.css) holds colour, type, radius, shadow and duration tokens. [`src/app/globals.css`](src/app/globals.css) maps the shadcn variables (`--primary`, `--ring`, `--muted-foreground`, …) onto them, so the generated primitives use the same palette without forks. Key values: primary blue `#3157DF`, button blue `#365FF1`, text `#151E32` / `#313C52` / `#59657A`, page `#FAFBFD`, cards `#FFFFFF`, editor surround `#F1F4F9`, light blue `#EAF0FF`, borders `#E2E6ED`.
- **Type.** Geist Sans everywhere (via `next/font`), with Geist Mono for code. Page headings are 32–36 px at weight 640 with slight negative tracking. Section headings are 16–20 px at 590. Document text is 17 px with 1.72 line height.
- **Shape.** Buttons have a 10 px radius, inputs 10 px, cards and panels 14–16 px, and the auth card 24 px. Spacing sits on a 4 px grid. Surfaces use a hairline border and a soft shadow, with no textures or decorative gradients.
- **Layout.**
  - The auth pages are a centred 460 px card on solid pale blue.
  - The dashboard has a top bar (logo, centred search with a Ctrl/⌘ K shortcut, account menu) and no sidebar. The content column is at most 1152 px. "Recently edited" shows four cards. Below it are view tabs, a list/grid toggle, and a table with Owner, Access and Last edited columns.
  - The editor has a breadcrumb header (logo, back to Documents, title, save state, collaborator avatars, Share, more). A floating toolbar sits above an 816 px page with about 68 px side padding. The page carries the large editable title, the owner and the last-edited time.
  - Sharing opens a 360 px panel on the right. On wide screens the panel docks beside the page. Below 1024 px it becomes a modal drawer.
- **Colour has jobs.** Blue marks actions and selection: the primary button, the active tab, active formatting, and the "Can edit" access level. File icons and avatars use fixed soft tones chosen by a stable hash, so a person or file keeps its colour everywhere.
- **Interaction states.** Every control has hover, focus-visible (a 2 px blue ring), active and disabled states. Async actions show a spinner and a pending label. Validation errors appear inline under the field.
- **Motion.** Transitions are 150–200 ms with ease-out curves. Movement is limited to the page fading in, the share panel sliding in, and buttons pressing. Everything is disabled under `prefers-reduced-motion`. The save indicator keeps a separate, unanimated screen-reader live region, so assistive tech never hears two states at once.
- **Responsive.**
  - On phones the dashboard search moves behind an icon, rows become compact (title, owner and time, access, actions), and "Recently edited" becomes a two-column grid.
  - The full table appears at 1024 px and up, so titles are never squeezed out.
  - The phone editor uses a full-width formatting bar with an overflow menu.
  - The E2E suite checks that 1440, 1280, 1024, 768, 390 and 375 px widths have no horizontal overflow and keep document titles readable.

## Backend responsibilities (Route Handlers)

| Route | Methods | Rules |
| --- | --- | --- |
| `/api/documents` | GET, POST | List visible documents; create with `owner_id = auth user` |
| `/api/documents/[id]` | GET, PATCH, DELETE | PATCH needs `baseVersion`. Content requires editor or owner; title requires editor or owner. DELETE is owner-only |
| `/api/documents/[id]/shares` | GET, POST | Owner only. POST looks up the user by exact email, inserts or updates the permission |
| `/api/documents/[id]/shares/[userId]` | PATCH, DELETE | Owner only. Change permission / revoke |

Every handler goes through `withAuth()`, which:

1. Verifies the user with `supabase.auth.getUser()`. This is validated by Supabase Auth, not just read from the cookie.
2. Validates IDs (UUID) and bodies (Zod) and requires `Content-Type: application/json`.
3. Maps errors to precise statuses: 401, 403, 404, 409, 413, 415, and 500 with no internal details exposed.
4. Sets `Cache-Control: no-store`.

The explicit role checks exist to give accurate errors and UI behavior. **They are not the security boundary.** All queries run as the user, so RLS applies even if a handler has a bug.

## Database schema

```
profiles          id (pk, fk auth.users, cascade) · email (unique) · display_name · created_at
documents         id · title (1–200) · content jsonb (must be {type:"doc"}, ≤1 MB) ·
                  owner_id (fk profiles, cascade) · version int · created_at · updated_at
document_shares   id · document_id (fk, cascade) · shared_with_user_id (fk, cascade) ·
                  permission enum(viewer, editor) · created_at · UNIQUE(document_id, shared_with_user_id)
```

Indexes: `documents(owner_id, updated_at desc)` for the dashboard and `document_shares(shared_with_user_id)` for "Shared with me". The unique constraint covers lookups by `(document_id, user)`.

Triggers:
- `on_auth_user_created` creates the profile, so the email is lowercased and the display name comes from the sign-up metadata.
- `documents_before_update` blocks any `owner_id` change, pins `id`/`created_at`, sets `updated_at = now()` and does `version = version + 1`.
- `documents_before_insert` makes the server control the timestamps and version.

## Authentication

- Supabase email/password through `@supabase/ssr`, with cookie-based sessions that work in server and client code.
- `proxy.ts` refreshes the session on every page request (`getClaims()`). It redirects signed-out users away from `/documents*` and signed-in users away from `/login` and `/signup`. This is only for UX; pages call `requireUser()` (backed by `getUser()`) themselves.
- Email confirmation stays enabled. Sign-up shows a "check your inbox" state. This also appears for already-registered emails, so addresses can't be probed. `/auth/confirm` handles both the `token_hash` and PKCE `code` link formats. `next` redirects are limited to same-origin paths.
- Demo and test users are created through the admin API from **local scripts only**, with passwords from env vars. The service-role key never reaches the app or Vercel.

## Authorization and sharing model

| Action | Owner | Editor | Viewer | Anyone else |
| --- | :-: | :-: | :-: | :-: |
| Read document | ✓ | ✓ | ✓ | ✗ (looks like 404) |
| Edit content | ✓ | ✓ | ✗ | ✗ |
| Rename | ✓ | ✓ | ✗ | ✗ |
| Share / change / revoke | ✓ | ✗ | ✗ | ✗ |
| Delete | ✓ | ✗ | ✗ | ✗ |
| Transfer ownership | ✗ (immutable) | ✗ | ✗ | ✗ |

*Decision:* editors can rename, as in Google Docs, because the title is part of the content they are trusted to edit. Ownership and access control stay with the owner.

How it is enforced in Postgres:

- **Policies** on all three tables. `anon` has no grants.
- **No recursive policies.** Policies that need another table call `SECURITY DEFINER` helpers (`is_document_owner`, `document_share_permission`, `can_view_profile`). These bypass RLS, which breaks the documents ↔ shares cycle that otherwise causes "infinite recursion detected in policy" errors. They only answer questions about `auth.uid()` and set `search_path = ''`.
- **Column-level grants:** clients can write only `documents.title`, `documents.content` (and `owner_id` on insert, which must equal the caller), `document_shares.permission` on update, and `profiles.display_name`. `version`, timestamps and emails can't be written through the API.
- **Profiles are not enumerable.** You can see your own profile and the profiles of people you share documents with, in either direction. Finding someone to share with goes through `find_profile_by_email()`, which requires an exact match and is callable only by authenticated users.
- **IDOR:** a document you can't access returns no rows, so the API returns 404 for both "missing" and "forbidden". Random or other users' IDs reveal nothing.

All of this is verified by `npm run verify:rls` (34 checks against the live database) and the two-user Playwright flow.

## Autosave design

`src/lib/autosave.ts` is a small, framework-free class with these properties:

- **Debounced** (800 ms) and **serialized.** Only one PATCH is in flight. Edits made meanwhile are merged and sent afterwards, so an older response can never overwrite a newer one.
- **Versioned.** Each PATCH sends `baseVersion`, and the server updates `WHERE id = ? AND version = ?`. If nothing matches, the server returns **409**, the client shows a conflict banner and locks the editor, and nothing is silently overwritten. Revoked access (403/404) is treated the same way.
- **Truthful status.** "Saved" appears only after the server confirms and nothing is pending. Failures keep the edits, show "Couldn't save — retrying", and retry every 4 s.
- **No redundant writes.** A change is skipped if its serialized content or title equals the last confirmed value.
- **Navigation safety.** The back button flushes first; if that fails, a dialog asks before leaving. `beforeunload` warns while there is unsaved work, `pagehide` sends a best-effort `keepalive` PATCH, unmount flushes, and Ctrl/⌘+S saves immediately.
- Read-only sessions never save, even when schema normalization emits an editor update.

## File import

The browser only, with no upload or storage: the File API reads the file and the result is converted on the client.

1. `validateImportFile`: extension allow-list (`.txt`, `.md`, `.markdown`), non-empty, ≤ 1 MB.
2. Strict UTF-8 decode (`TextDecoder({fatal:true})`) and NUL-byte check to reject binary files.
3. Convert to **Tiptap JSON directly.** Markdown goes through `marked`'s *lexer* (tokens, not HTML) and is mapped node by node. Raw HTML becomes literal text, and links are limited to http/https/mailto. No HTML string is ever parsed or rendered, so imported files can't inject markup.
4. POST `/api/documents` with `{ title, content }`. The server validates the content shape, size and depth with Zod again, and the database checks it once more.

## Security considerations

| Concern | Mitigation |
| --- | --- |
| Auth bypass | `getUser()` on every API call and page; proxy is only an optimization |
| IDOR / cross-tenant reads | RLS on every table; non-visible IDs return 404 |
| Privilege escalation | Owner-only share policies, self-share blocked, column grants, immutable `owner_id` trigger |
| Stale or overwriting writes | Versioned updates + 409 + serialized client saves |
| XSS | React escaping; Tiptap renders from a fixed schema; importer never produces HTML; unsafe link protocols dropped |
| CSRF | SameSite=Lax session cookies; JSON content type required (forces CORS preflight); sign-out is POST |
| Input abuse | Zod limits (title 200, content 1 MB, nesting depth 40), DB `CHECK` constraints, body size cap |
| Secrets | Only the URL and publishable key are public. Service-role key is used only in local scripts and is gitignored (`.env*`) |
| User enumeration | Exact-match lookup only, for authenticated users; uniform sign-up response |

Not claimed: a formal audit, rate limiting on the API routes (Supabase Auth rate-limits auth endpoints), or a CSP header.

## Tradeoffs

- **Route Handlers instead of the browser talking to Supabase directly.** This is a little more code, but it gives validation, clear errors and a single API surface while RLS still applies underneath.
- **Optimistic concurrency instead of CRDT collaboration.** It is simple and correct for a 4–6 hour scope, but concurrent editors get a conflict instead of a merge.
- **Client-side search.** It is instant and avoids extra infrastructure. Postgres full-text search would replace it at scale.
- **Two queries for the list** (documents + my shares) instead of a view or RPC. This keeps RLS straightforward.

## Intentionally excluded

Real-time co-editing and presence, comments, version history, trash, folders, teams/workspaces, email invitations, DOCX/PDF import, AI features, billing, analytics, dark mode, Redis, Docker and a separate backend. All are out of scope for the assessment's timebox.
