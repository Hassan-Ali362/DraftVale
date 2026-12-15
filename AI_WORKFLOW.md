# AI workflow note

I used an AI coding agent as the main implementer and kept the decisions about scope, stack and acceptance criteria to myself. "The agent" below means Claude Code.

## Tools

| Tool | Used for |
| --- | --- |
| **Claude Code** (Claude Opus 5.5, in VS Code) | Implementation, SQL and RLS policies, tests, running checks, Supabase configuration, first drafts of documentation |
| **Claude Code** (Claude desktop app) | Final pass: restructuring these notes, checking them against the code, re-running static checks, unit tests and build |
| **shadcn CLI** | Generating accessible UI primitives |
| **Playwright** | Browser automation for end-to-end checks and screenshots |
| **UI/UX Pro Max, Hallmark** (agent design skills) | Palette and token direction in the first redesign |

## What I directed

- **The execution brief.** Fixed the stack (Next.js App Router, Supabase Auth/Postgres/RLS, Tiptap, Zod, Vitest, Vercel), excluded Docker, Redis and a separate backend, required server and database enforcement of sharing, held the 4–6 hour scope, and banned fabricated results.
- **Design.** Requested a redesign, renamed the product to DraftVale, then supplied mockups and a written spec for the final interface.
- **Infrastructure and access.** Chose the Supabase project and supplied its access through a gitignored file. Deployed to Vercel myself instead of giving the agent a deployment token.

## Where AI materially sped up the work

- Scaffolding the data layer, API routes, validation schemas and UI in one pass, following the Next.js 16 documentation shipped with the package (middleware is now `proxy`, and caching behavior changed).
- Writing the RLS migration with helper functions, column grants and triggers.
- Writing a real-database authorization script and a two-user browser test, both slow to write by hand.
- Applying the schema through the Supabase Management API and reading the settings back.

## AI output that was corrected, changed or rejected

First drafts were not trusted; these came out of tests, lint, screenshots and review.

| Problem | Resolution |
| --- | --- |
| A read-only editor could emit an update, sending a viewer a false "no permission" error | Save only from editable sessions; assertion added to the browser test |
| Collaborators on a document could see each other's profiles | Tightened to owner ↔ collaborator (least privilege) |
| `setState` inside an effect caused cascading renders | Removed after lint flagged it |
| Animated save label left the old "Saved" in the page, so a test passed early and screen readers could hear two states | Animation hidden from assistive tech; separate live region and `data-status` attribute |
| At 768 px the table squeezed document titles to zero width, and the overflow test still passed | Breakpoint moved to 1024 px; test now asserts titles stay readable |
| A design skill's stylesheet matched the same attribute as the UI primitives and broke buttons | Selector rescoped |
| Vitest 5 dependency conflict | Upgraded Node types instead of forcing with `--legacy-peer-deps` |
| End-to-end timeout | Traced to an orphaned server serving an old build, instead of raising timeouts |
| Unfamiliar `cn` package added by a generator | Provenance confirmed before keeping it |
| Planned email-template change rejected by Supabase's free tier | Kept the default template and handled its code-exchange flow |

## How correctness, UX and reliability were verified

- **Correctness:** TypeScript, ESLint, production build and 24 unit tests covering import conversion (including unsafe input), validation, permissions and autosave concurrency.
- **Security:** a script signs in as real users and tries to break each rule in the permission table. Hiding a button is never treated as protection.
- **Reliability:** a browser test runs the full two-account flow (create, format, reload, share, view, edit, revoke) against a production build, including direct API calls that must fail.
- **UX:** screenshots reviewed at desktop, tablet and phone sizes; loading, empty and error states; keyboard shortcuts; labelled controls; reduced-motion support.

## What I take from this

The agent was fastest at producing code and weakest at knowing when "passing" did not mean "working": the hidden-title bug passed an overflow test. The useful work was defining checks that match what a user experiences, and keeping the security boundary somewhere the generated UI code could not weaken it.
