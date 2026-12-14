# Walkthrough script (target ≈ 4:30)

Record the **deployed** app at 1440×900 or larger, with browser zoom at 110–125% so the text is readable. Before recording: open two browser profiles (or one normal and one incognito window) signed in as the owner and the collaborator. Have a small `.md` file ready, e.g. `launch-brief.md`.

---

### 0:00–0:30 · Introduction
> "This is Ajaia Workspace — a focused document editor where you write, import and share documents with teammates. The interesting part isn't the editor itself, it's that persistence and permissions are genuinely enforced: formatting survives reloads, saves can't clobber each other, and sharing is enforced in the database. I'll show the product, then the engineering decisions."

*Show: login page → sign in as the owner.*

### 0:30–1:15 · Dashboard and document creation
> "The dashboard separates what I own from what's shared with me — shared documents have a different icon and show the owner and my access level. Search filters by title or owner."

*Show: All / My documents / Shared with me, type in search, then click **New document**.*

> "New document creates a row owned by me and drops me straight into the editor. I'll rename it here."

*Type the title "Q3 planning". Point at the save indicator changing from Saving… to Saved.*

### 1:15–2:00 · Editing and persistence
> "The editor is Tiptap. I have headings, bold, italic, underline, lists, quotes, undo and redo — all with keyboard shortcuts shown in the tooltips."

*Add a heading, a bold phrase and a bulleted list.*

> "'Saved' only appears after the database confirms the write. Saves are debounced, there's only ever one request in flight, and every save carries the version it was based on — so a stale save gets a conflict instead of overwriting newer work. Content is stored as Tiptap JSON in a Postgres jsonb column, so…"

*Press Ctrl/⌘+R.* "…after a refresh, the structure and formatting are exactly as I left them."

### 2:00–2:40 · File import
*Back to the dashboard → Import file → drag in `launch-brief.md`.*
> "Import accepts Markdown and text up to a megabyte. It's validated in the browser, then converted straight from Markdown tokens into editor JSON — no HTML step — so a file can't inject markup. The result is an ordinary editable document."

*Edit a line of the imported doc. Optionally show that a PDF is rejected with a clear message.*

### 2:40–3:30 · Sharing and permissions
*Open the Q3 doc → Share → invite the collaborator's email as **Can view**.*
> "Sharing works by the email of an existing account. Switching to my collaborator…"

*Second window: Shared with me → open the doc.* "…it shows up under Shared with me, read-only — no toolbar, no title editing, no share button. And that's not just hidden UI: the database rejects a viewer's write."

*Owner window: change to **Can edit**. Collaborator: reload and type a sentence → Saved. Owner: reload to show the edit.*

*Owner: remove access. Collaborator: reload →* "This document isn't available." "Revocation is immediate, and the response is identical to a document that doesn't exist, so IDs leak nothing."

### 3:30–4:15 · Engineering decisions
*(Optionally show ARCHITECTURE.md or the migration file.)*
> "It's one Next.js app on Vercel plus Supabase — no separate server. Route Handlers validate input with Zod and give precise errors, but they query Supabase as the signed-in user, so Postgres Row Level Security is the real boundary. To avoid the classic recursive-policy problem between documents and shares, the policies call small security-definer helper functions. Column-level grants mean clients can only ever write the title and content; ownership is immutable via a trigger. I verify all of this with a script that runs 34 attack-style checks against the live database with real user sessions, plus a Playwright test of this exact two-user flow."

### 4:15–4:45 · AI workflow and tradeoffs
> "I built this with Claude Code as a pair: I set the scope, stack and constraints; it implemented and ran the checks, and the tests caught real issues — for example a bug where a viewer's click could trigger a save attempt. What I deliberately left out: real-time co-editing — concurrent edits get a conflict instead of a merge — plus version history, DOCX import and email invitations. The README lists the limitations honestly. Thanks for watching."

---

**Recording checklist:** notifications off · bookmarks bar hidden · demo data seeded · second account ready · one take per section is fine · trim dead air.
