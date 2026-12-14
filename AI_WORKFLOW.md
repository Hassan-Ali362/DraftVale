# AI workflow

This document is an honest record of how AI was used. Where it says "the AI", it means the coding agent. Where it says "I", it means me, the candidate.

## Tools used

| Tool | Used for |
| --- | --- |
| **Claude Code** (Anthropic, Claude Opus 5.5) in VS Code | Inspecting the environment, implementation, SQL and RLS design, tests, running checks, configuring Supabase through its Management API, and drafting these docs |
| **shadcn CLI** | Generating the UI primitives (Radix-based) |
| **Playwright** (headless Chromium) | Driving the real app for end-to-end checks and screenshots, since the agent had no browser-control tools |

## What I decided

- **The brief and constraints.** I wrote a detailed execution brief that fixed the stack (Next.js App Router, Supabase Auth/Postgres/RLS, Tiptap, Zod, Vitest, Vercel). It also ruled out Docker, Redis and a separate backend, required real server/database enforcement of sharing, kept the scope inside the 4–6 hour timebox, and banned fake results.
- **Environment and access.** I supplied a Supabase access token (kept in a gitignored file) and chose to reuse the Supabase project I had already created. I chose to handle the Vercel deployment myself rather than give the agent a Vercel token.
- _Candidate: add here any further decisions you made or changed while reviewing (e.g. permissions semantics, design changes)._

## Where AI accelerated the work

- Scaffolding the data layer, Route Handlers, schemas and UI components in one pass, following the patterns in the installed Next 16 docs (it read `node_modules/next/dist/docs` because Next 16 renames middleware to `proxy` and changes caching under Cache Components).
- Writing the RLS migration with `SECURITY DEFINER` helpers to avoid recursive policies, plus column-level grants and triggers.
- Writing a real-database attack script (`verify:rls`) and a two-user Playwright flow, which would be slow to write by hand.
- Applying the migration and auth settings through the Supabase Management API, then reading them back to confirm.

## AI output that was corrected, changed or rejected

These came from running the checks, not from trusting the first draft:

1. **Viewer false-conflict bug.** In review, the AI found that StarterKit's TrailingNode can emit an editor update in read-only mode, which would have triggered a save and then a 403 "no permission" banner for viewers. It fixed this by saving only from editable sessions, and added an E2E assertion for it.
2. **Profile visibility tightened.** The first draft let co-collaborators see each other's profiles. This was reduced to owner ↔ collaborator only (least privilege).
3. **Lint caught a cascading-render effect** (`setState` inside `useEffect` in the app shell). It was removed because link clicks already close the drawer.
4. **Email template customization rejected by the platform.** The plan was to switch the confirmation email to the token-hash format. Supabase's free tier refuses template edits without custom SMTP, so the default template was kept, the PKCE `code` path is handled instead, and the user-facing message was adjusted.
5. **Dependency conflict.** Vitest 5 needed newer `@types/node`. The fix was to upgrade to Node 24 types (matching the installed runtime), not to force-install with `--legacy-peer-deps`.
6. **A test-environment failure was diagnosed rather than papered over.** One E2E run was slow and timed out. The cause was an orphaned server process serving an outdated build. It was killed and the run repeated, instead of only raising timeouts.
7. **Unknown package checked.** shadcn's init added a package named `cn`. Its provenance (the official `shadcn-ui/cn` repo) was confirmed before keeping it.
8. **Mobile layout.** Screenshots showed the "recent" cards duplicating the list on phones, so they are hidden below the `sm` breakpoint.

## How generated code was reviewed and verified

- **Static checks:** `tsc --noEmit`, ESLint and `next build` run after each major change.
- **Unit tests (Vitest, 24):** Markdown/TXT conversion including XSS-style inputs and unsafe links, file validation (type, size, binary), Zod schemas, the capability map, and the autosave guarantees (debounce, no concurrent saves, newer edits sent with newer versions, no premature "Saved", retry after failure, conflict stops retries).
- **Database authorization (34 checks, live Supabase):** IDOR, viewer edit/rename/escalation/sharing attempts, editor ownership takeover/delete/sharing attempts, column-write attempts, stale-version writes, revocation and anonymous access.
- **End-to-end (Playwright, 4 tests, against a production build):** the full flow from the brief with two separate accounts, direct API calls by a viewer (403) and a revoked user (404), import (valid and invalid files), signed-out redirects/401, mobile and tablet layouts with overflow checks, and no console errors.
- **Visual review:** the screenshots in `docs/screenshots/` were inspected, and issues were fixed.
- _Candidate: describe your own review here (what you read line by line, what you tested manually, what you changed)._

## How security and UX were evaluated

- **Security:** the database is treated as the boundary. Every rule in the permission table (ARCHITECTURE.md) has an automated check that tries to break it with a real user session. The UI hiding buttons is never relied on.
- **UX:** every async action has loading, error and empty states. Save status reflects only server-confirmed state. Dialogs are Radix (focus trap, Escape, labelled). Controls have accessible names and tooltips with shortcuts. Reduced motion is honored.
