# Architecture note

## What I prioritized

With a 4–6 hour budget, the aim was a narrow product that is trustworthy, ahead of a broad one that is fragile. In order:

1. **No data loss.** An editor that loses or silently overwrites text has failed, whatever else it does.
2. **Real access control.** Sharing is enforced in the database, not by hiding buttons.
3. **A coherent editing flow.** Create, format, save, reopen, import and share without dead ends.
4. **A testable deployment.** One app and one managed backend on free tiers.

## System overview

```
Browser     Dashboard, Tiptap editor, Autosaver, file import (converted locally)
   │  fetch /api/*  (JSON)                         Supabase Auth (sign-in, sign-up)
   ▼
Next.js     proxy.ts          session refresh and redirects (convenience only)
on Vercel   Server Components first render of list and document
            Route Handlers    validate (Zod) → verify user → check role
            data.ts           single data-access layer
   │  supabase-js with the signed-in user's token (never the service role)
   ▼
Supabase    profiles · documents · document_shares
Postgres    RLS policies, column grants, triggers   ← security boundary
```

## Key decisions and tradeoffs

| Decision | Why | What it costs |
| --- | --- | --- |
| **One Next.js app + Supabase** | Postgres, Auth and RLS with no server to operate | Coupling to Supabase's auth and policy model |
| **Route Handlers in front of the database** | One API surface, input validation, accurate 401/403/404/409 errors | An extra layer compared with calling Supabase from the browser |
| **Authorization in RLS** | A bug in a handler cannot leak another user's data, because queries run as that user | Policy logic lives in SQL and needs its own tests |
| **Tiptap JSON in `jsonb`** | Preserves structure exactly; no HTML sanitizing on read | Server-side text search would need extraction |
| **Optimistic concurrency, not CRDT** | Small, predictable and correct within the timebox | Concurrent editors get a conflict, not a merge |
| **Import converted in the browser** | No file storage, upload pipeline or cleanup job | The original file is not retained |
| **Client-side search** | Instant, no extra infrastructure | Limited to the 500 most recent documents |

## Data model

```
profiles         id → auth.users · email (unique) · display_name
documents        id · title (1–200) · content jsonb (≤1 MB) · owner_id → profiles
                 version · created_at · updated_at
document_shares  document_id · shared_with_user_id · permission (viewer | editor)
                 UNIQUE (document_id, shared_with_user_id)
```

Triggers create the profile on sign-up, keep `owner_id` immutable, and make `version` and timestamps server-controlled.

## Authorization model

| Action | Owner | Editor | Viewer | Others |
| --- | :-: | :-: | :-: | :-: |
| Read | ✓ | ✓ | ✓ | ✗ (404) |
| Edit and rename | ✓ | ✓ | ✗ | ✗ |
| Manage sharing | ✓ | ✗ | ✗ | ✗ |
| Delete | ✓ | ✗ | ✗ | ✗ |

- **No recursive policies.** Cross-table checks go through `SECURITY DEFINER` functions with an empty `search_path`, which avoids the documents ↔ shares policy cycle.
- **Column grants** limit which fields a client can write, so version, timestamps and ownership cannot be forged through the API.
- **No existence leaks on documents.** "Missing" and "not yours" both return 404.

## Save pipeline

```
keystroke → 800 ms debounce → PATCH { content, baseVersion }
          → UPDATE … WHERE id = ? AND version = ?
          → 1 row: "Saved"   |   0 rows: 409 → editor locks, user is told
```

The `Autosaver` class is framework-free and unit-tested. It keeps at most one request in flight, merges edits made meanwhile, shows "Saved" only after server confirmation, and retries failures without discarding edits.

## Security notes

| Risk | Mitigation |
| --- | --- |
| Forged or expired session | `getUser()` verifies with Supabase Auth on each API call |
| Cross-user access (IDOR) | RLS on all three tables; anonymous role has no grants |
| Stored XSS via content or import | Fixed editor schema; importer never produces HTML; unsafe link protocols dropped |
| CSRF | SameSite=Lax cookies and a required JSON content type |
| Oversized or malformed input | Zod limits on title, size and depth; database `CHECK` constraints |

**Accepted gaps for this scope:** no API rate limiting and no Content-Security-Policy header. Sharing uses an exact-email lookup, so a signed-in user can learn whether a specific address has an account. A production version would use pending invitations with a uniform response.

## Deliberately out of scope

Real-time presence and co-editing, comments, version history, trash, folders, teams, email invitations, DOCX/PDF import and a separate backend.
