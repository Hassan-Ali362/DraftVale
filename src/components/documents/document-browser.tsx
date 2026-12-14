"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { ExternalLink, FileText, Loader2, MoreHorizontal, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PersonAvatar } from "@/components/workspace/person-avatar";
import { ImportButton, ImportDropzone } from "./import-dialog";
import { useCreateDocument } from "./use-create-document";
import { api } from "@/lib/api/client";
import { capabilitiesFor, roleLabel } from "@/lib/documents/permissions";
import type { DocumentSummary } from "@/lib/documents/types";
import { fullDate, personName, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export type View = "all" | "mine" | "shared";

const HEADINGS: Record<View, { title: string; empty: string }> = {
  all: { title: "All documents", empty: "Your workspace is empty" },
  mine: { title: "My documents", empty: "You haven't created any documents yet" },
  shared: { title: "Shared with me", empty: "Nothing has been shared with you yet" },
};

export function DocumentBrowser({
  documents,
  view,
  userId,
}: {
  documents: DocumentSummary[];
  view: View;
  userId: string;
}) {
  const [query, setQuery] = useState("");
  const [renaming, setRenaming] = useState<DocumentSummary | null>(null);
  const [deleting, setDeleting] = useState<DocumentSummary | null>(null);
  const { create, creating } = useCreateDocument();

  const inView = useMemo(
    () =>
      documents.filter((d) => (view === "mine" ? d.role === "owner" : view === "shared" ? d.role !== "owner" : true)),
    [documents, view],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return inView;
    return inView.filter(
      (d) => d.title.toLowerCase().includes(q) || personName(d.owner).toLowerCase().includes(q) || d.owner.email.includes(q),
    );
  }, [inView, query]);

  const recent = view === "all" && !query ? inView.slice(0, 4) : [];
  const heading = HEADINGS[view];

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-16 sm:px-8 lg:pt-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{heading.title}</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {inView.length} {inView.length === 1 ? "document" : "documents"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title or owner"
              aria-label="Search documents"
              className="h-9 bg-card pl-8"
            />
          </div>
          <ImportButton className="hidden h-9 sm:inline-flex lg:hidden" />
          <Button className="h-9 lg:hidden" onClick={() => create()} disabled={creating} aria-label="New document">
            {creating ? <Loader2 className="animate-spin" /> : <Plus />}
            <span className="hidden sm:inline">New</span>
          </Button>
        </div>
      </div>

      {recent.length > 0 && (
        <section aria-labelledby="recent-heading" className="mt-8 hidden sm:block">
          <h2 id="recent-heading" className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Jump back in
          </h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recent.map((doc, i) => (
              <RecentCard key={doc.id} doc={doc} index={i} />
            ))}
          </ul>
        </section>
      )}

      <section aria-label={heading.title} className="mt-8">
        {inView.length === 0 ? (
          <EmptyState view={view} onCreate={() => create()} creating={creating} title={heading.empty} />
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed px-6 py-14 text-center">
            <p className="text-sm font-medium">No documents match “{query}”</p>
            <p className="mt-1 text-sm text-muted-foreground">Try a different title or owner name.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border bg-card shadow-[var(--shadow-soft)]">
            <div className="hidden grid-cols-[minmax(0,1fr)_11rem_8.5rem_2.5rem] gap-4 border-b bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground md:grid">
              <span>Name</span>
              <span>Owner</span>
              <span>Last edited</span>
              <span className="sr-only">Actions</span>
            </div>
            <ul className="divide-y">
              {filtered.map((doc) => (
                <DocumentRow
                  key={doc.id}
                  doc={doc}
                  isMine={doc.owner.id === userId}
                  onRename={() => setRenaming(doc)}
                  onDelete={() => setDeleting(doc)}
                />
              ))}
            </ul>
          </div>
        )}
      </section>

      <RenameDialog doc={renaming} onClose={() => setRenaming(null)} />
      <DeleteDialog doc={deleting} onClose={() => setDeleting(null)} />
    </main>
  );
}

function RecentCard({ doc, index }: { doc: DocumentSummary; index: number }) {
  const reduce = useReducedMotion();
  const shared = doc.role !== "owner";
  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: index * 0.04, ease: "easeOut" }}
    >
      <Link
        href={`/documents/${doc.id}`}
        className="group flex h-full flex-col rounded-lg border bg-card p-4 shadow-[var(--shadow-soft)] transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-ring/40 hover:shadow-[var(--shadow-pop)] motion-reduce:hover:translate-y-0"
      >
        <span className="flex items-center justify-between">
          <DocIcon shared={shared} />
          {shared && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{roleLabel(doc.role)}</span>
          )}
        </span>
        <span className="mt-4 line-clamp-2 font-medium leading-snug group-hover:text-primary">{doc.title}</span>
        <span className="mt-auto pt-3 text-xs text-muted-foreground" suppressHydrationWarning>
          {shared ? `${personName(doc.owner)} · ` : ""}
          {relativeTime(doc.updatedAt)}
        </span>
      </Link>
    </motion.li>
  );
}

function DocIcon({ shared }: { shared: boolean }) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-md",
        shared ? "bg-[oklch(0.94_0.03_60)] text-[oklch(0.45_0.08_55)]" : "bg-accent text-accent-foreground",
      )}
      aria-hidden="true"
    >
      {shared ? <Users className="size-4" /> : <FileText className="size-4" />}
    </span>
  );
}

function DocumentRow({
  doc,
  isMine,
  onRename,
  onDelete,
}: {
  doc: DocumentSummary;
  isMine: boolean;
  onRename: () => void;
  onDelete: () => void;
}) {
  const can = capabilitiesFor(doc.role);
  const shared = doc.role !== "owner";
  return (
    <li className="group relative grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/40 md:grid-cols-[minmax(0,1fr)_11rem_8.5rem_2.5rem]">
      <div className="flex min-w-0 items-center gap-3">
        <DocIcon shared={shared} />
        <div className="min-w-0">
          <Link
            href={`/documents/${doc.id}`}
            className="block truncate font-medium outline-none after:absolute after:inset-0 focus-visible:underline"
          >
            {doc.title}
          </Link>
          <p className="truncate text-xs text-muted-foreground md:hidden" suppressHydrationWarning>
            {shared ? `Shared by ${personName(doc.owner)} · ${roleLabel(doc.role)}` : "Owned by you"} ·{" "}
            {relativeTime(doc.updatedAt)}
          </p>
          {shared && (
            <p className="hidden text-xs text-muted-foreground md:block">Shared with you · {roleLabel(doc.role)}</p>
          )}
        </div>
      </div>
      <div className="hidden min-w-0 items-center gap-2 text-sm md:flex">
        <PersonAvatar person={doc.owner} size="sm" />
        <span className="truncate text-muted-foreground">{isMine ? "You" : personName(doc.owner)}</span>
      </div>
      <time
        dateTime={doc.updatedAt}
        title={fullDate(doc.updatedAt)}
        className="hidden text-sm text-muted-foreground md:block"
        suppressHydrationWarning
      >
        {relativeTime(doc.updatedAt)}
      </time>
      <div className="relative z-10 flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${doc.title}`}
              className="text-muted-foreground opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100 md:opacity-0 md:focus-visible:opacity-100"
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem asChild>
              <Link href={`/documents/${doc.id}`}>
                <ExternalLink />
                Open
              </Link>
            </DropdownMenuItem>
            {can.canRename && (
              <DropdownMenuItem onSelect={onRename}>
                <Pencil />
                Rename
              </DropdownMenuItem>
            )}
            {can.canDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                  <Trash2 />
                  Delete
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}

function EmptyState({
  view,
  title,
  onCreate,
  creating,
}: {
  view: View;
  title: string;
  onCreate: () => void;
  creating: boolean;
}) {
  if (view === "shared") {
    return (
      <div className="rounded-lg border border-dashed px-6 py-16 text-center">
        <span className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Users className="size-5" />
        </span>
        <p className="text-sm font-medium">{title}</p>
        <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
          When a teammate shares a document with your email, it will appear here.
        </p>
      </div>
    );
  }
  return (
    <div className="grid gap-6 rounded-lg border bg-card p-6 shadow-[var(--shadow-soft)] sm:p-8 md:grid-cols-2 md:items-center">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
          Start from a blank page, or bring in an existing Markdown or text file — formatting comes with it.
        </p>
        <Button className="mt-5" onClick={onCreate} disabled={creating}>
          {creating ? <Loader2 className="animate-spin" /> : <Plus />}
          New blank document
        </Button>
      </div>
      <ImportDropzone compact />
    </div>
  );
}

function RenameDialog({ doc, onClose }: { doc: DocumentSummary | null; onClose: () => void }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!doc) return;
    const title = String(new FormData(e.currentTarget).get("title") ?? "").trim();
    if (!title) return setError("Title cannot be empty");
    setPending(true);
    try {
      await api.updateDocument(doc.id, { title, baseVersion: doc.version });
      toast.success("Document renamed");
      onClose();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't rename");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={Boolean(doc)} onOpenChange={(o) => !o && (onClose(), setError(null))}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={onSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Rename document</DialogTitle>
          </DialogHeader>
          <Input name="title" defaultValue={doc?.title} maxLength={200} autoFocus aria-label="Document title" aria-invalid={Boolean(error)} />
          {error && <p className="text-xs text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({ doc, onClose }: { doc: DocumentSummary | null; onClose: () => void }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onConfirm() {
    if (!doc) return;
    setPending(true);
    try {
      await api.deleteDocument(doc.id);
      toast.success(`Deleted “${doc.title}”`);
      onClose();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't delete");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={Boolean(doc)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete “{doc?.title}”?</DialogTitle>
          <DialogDescription>
            This permanently deletes the document for you and everyone it&apos;s shared with. This can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Delete document
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
