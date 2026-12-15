"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Crown,
  ExternalLink,
  Eye,
  FileText,
  LayoutGrid,
  List,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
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
import { useDocumentSearch } from "@/components/workspace/app-shell";
import { ImportButton, ImportDropzone } from "./import-dialog";
import { useCreateDocument } from "./use-create-document";
import { api } from "@/lib/api/client";
import { capabilitiesFor, roleLabel } from "@/lib/documents/permissions";
import type { DocumentSummary } from "@/lib/documents/types";
import { personName } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RelativeTime } from "./relative-time";

export type View = "all" | "mine" | "shared";

const TABS: { view: View; label: string; empty: string }[] = [
  { view: "all", label: "All documents", empty: "Your workspace is empty" },
  { view: "mine", label: "My documents", empty: "You haven't created any documents yet" },
  { view: "shared", label: "Shared with me", empty: "Nothing has been shared with you yet" },
];

type Actions = { onRename: (doc: DocumentSummary) => void; onDelete: (doc: DocumentSummary) => void };

export function DocumentBrowser({
  documents,
  view,
  userId,
}: {
  documents: DocumentSummary[];
  view: View;
  userId: string;
}) {
  const { query } = useDocumentSearch();
  const [layout, setLayout] = useState<"list" | "grid">("list");
  const [showRecent, setShowRecent] = useState(true);
  const [renaming, setRenaming] = useState<DocumentSummary | null>(null);
  const [deleting, setDeleting] = useState<DocumentSummary | null>(null);
  const { create, creating } = useCreateDocument();
  const actions: Actions = { onRename: setRenaming, onDelete: setDeleting };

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

  const recent = query ? [] : documents.slice(0, 4);
  const tab = TABS.find((t) => t.view === view) ?? TABS[0];
  const ownerLabel = (doc: DocumentSummary) => (doc.owner.id === userId ? "You" : personName(doc.owner));

  return (
    <main className="mx-auto w-full max-w-[72rem] flex-1 px-4 pt-7 pb-20 sm:px-6 sm:pt-10 lg:px-8 lg:pt-14">
      <div className="flex items-center justify-between gap-3">
        <h1 className="max-w-none shrink-0 text-[1.875rem] leading-tight font-[640] tracking-[-0.03em] whitespace-nowrap text-ink sm:text-[2.25rem]">
          Documents
        </h1>
        <div className="flex items-center gap-2 sm:gap-3">
          <ImportButton className="h-10 px-3.5 sm:h-11 sm:px-4" />
          <Button className="h-10 px-3.5 sm:h-11 sm:px-4" onClick={() => create()} disabled={creating} aria-label="New document">
            {creating ? <Loader2 className="animate-spin" /> : <Plus className="size-[18px]" />}
            <span className="sm:hidden">New</span>
            <span className="hidden sm:inline">New document</span>
          </Button>
        </div>
      </div>

      {recent.length > 0 && (
        <section aria-labelledby="recent-heading" className="mt-8 sm:mt-10">
          <h2 id="recent-heading" className="max-w-none text-base font-[590] tracking-[-0.01em] text-ink-2">
            <button
              type="button"
              onClick={() => setShowRecent((v) => !v)}
              aria-expanded={showRecent}
              aria-controls="recent-list"
              className="-mx-1.5 inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 transition-colors duration-[var(--dur-micro)] hover:bg-paper-2 hover:text-ink"
            >
              Recently edited
              <ChevronDown
                className={cn("size-4 text-ink-3 transition-transform duration-[var(--dur-short)]", !showRecent && "-rotate-90")}
              />
            </button>
          </h2>
          {showRecent && (
            <ul id="recent-list" className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {recent.map((doc) => (
                <DocumentCard key={doc.id} doc={doc} owner={ownerLabel(doc)} actions={actions} />
              ))}
            </ul>
          )}
        </section>
      )}

      <section aria-label={tab.label} className="mt-9 sm:mt-11">
        <div className="flex items-center justify-between gap-3">
          <nav aria-label="Document views" className="no-scrollbar -mx-4 flex overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <ul className="flex gap-1">
              {TABS.map((t) => {
                const active = t.view === view;
                return (
                  <li key={t.view}>
                    <Link
                      href={t.view === "all" ? "/documents" : `/documents?view=${t.view}`}
                      aria-current={active ? "page" : undefined}
                      scroll={false}
                      className={cn(
                        "flex h-10 items-center rounded-[var(--radius-button)] px-2.5 text-sm whitespace-nowrap transition-colors duration-[var(--dur-micro)] sm:px-4 sm:text-[0.9375rem]",
                        active ? "bg-blue-soft font-medium text-blue" : "text-ink-3 hover:bg-paper-2 hover:text-ink",
                      )}
                    >
                      {t.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div
            role="group"
            aria-label="Layout"
            className="hidden shrink-0 items-center gap-0.5 rounded-[var(--radius-button)] border border-rule bg-paper-2 p-0.5 sm:flex"
          >
            {(["list", "grid"] as const).map((l) => (
              <button
                key={l}
                type="button"
                aria-label={l === "list" ? "List view" : "Grid view"}
                aria-pressed={layout === l}
                onClick={() => setLayout(l)}
                className={cn(
                  "flex size-9 items-center justify-center rounded-lg transition-[background-color,color,box-shadow] duration-[var(--dur-micro)]",
                  layout === l ? "bg-cotton text-ink shadow-[0_1px_2px_rgb(var(--shade)/0.08)]" : "text-ink-3 hover:text-ink",
                )}
              >
                {l === "list" ? <List className="size-[18px]" /> : <LayoutGrid className="size-[18px]" />}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          {inView.length === 0 ? (
            <EmptyState view={view} onCreate={() => create()} creating={creating} title={tab.empty} />
          ) : filtered.length === 0 ? (
            <div className="rounded-[var(--radius-panel)] border border-dashed border-rule-2 bg-cotton px-6 py-14 text-center">
              <p className="text-[0.9375rem] font-medium text-ink">No documents match “{query}”</p>
              <p className="mt-1 text-sm text-ink-3">Try a different title or owner name.</p>
            </div>
          ) : layout === "grid" ? (
            <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {filtered.map((doc) => (
                <DocumentCard key={doc.id} doc={doc} owner={ownerLabel(doc)} actions={actions} showAccess />
              ))}
            </ul>
          ) : (
            <div className="overflow-hidden rounded-[var(--radius-panel)] border border-rule bg-cotton shadow-[var(--cast-stock)]">
              <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,13rem)_9.5rem_10rem_2.5rem] items-center gap-4 border-b border-rule bg-paper px-6 py-4 text-sm text-ink-3 lg:grid">
                <span>Document name</span>
                <span>Owner</span>
                <span>Access</span>
                <span className="flex items-center gap-1.5">
                  Last edited <span aria-label="newest first" className="text-xs">↓</span>
                </span>
                <span className="sr-only">Actions</span>
              </div>
              <ul className="divide-y divide-rule">
                {filtered.map((doc) => (
                  <DocumentRow key={doc.id} doc={doc} owner={ownerLabel(doc)} actions={actions} />
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <RenameDialog doc={renaming} onClose={() => setRenaming(null)} />
      <DeleteDialog doc={deleting} onClose={() => setDeleting(null)} />
    </main>
  );
}

const FILE_TONES = [
  "bg-[var(--color-tone-sky)] text-[var(--color-tone-sky-ink)]",
  "bg-[var(--color-tone-peach)] text-[var(--color-tone-peach-ink)]",
  "bg-[var(--color-tone-mint)] text-[var(--color-tone-mint-ink)]",
  "bg-[var(--color-tone-lilac)] text-[var(--color-tone-lilac-ink)]",
];

function fileTone(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return FILE_TONES[h % FILE_TONES.length];
}

function FileIcon({ id, className }: { id: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("flex size-10 shrink-0 items-center justify-center rounded-[10px]", fileTone(id), className)}
    >
      <FileText className="size-5" strokeWidth={1.75} />
    </span>
  );
}

function Access({ role, className }: { role: DocumentSummary["role"]; className?: string }) {
  const Icon = role === "owner" ? Crown : role === "editor" ? Pencil : Eye;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-sm whitespace-nowrap",
        role === "editor" ? "text-blue" : "text-ink-2",
        className,
      )}
    >
      <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      {roleLabel(role)}
    </span>
  );
}

function Meta({ owner, iso }: { owner: string; iso: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[0.8125rem] text-ink-3 sm:text-sm">
      <span className="truncate">{owner}</span>
      <span aria-hidden="true">·</span>
      <RelativeTime iso={iso} className="shrink-0" />
    </span>
  );
}

function DocActions({ doc, actions, className }: { doc: DocumentSummary; actions: Actions; className?: string }) {
  const can = capabilitiesFor(doc.role);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${doc.title}`} className={cn("relative z-10 text-ink-3", className)}>
          <MoreHorizontal className="size-5" />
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
          <DropdownMenuItem onSelect={() => actions.onRename(doc)}>
            <Pencil />
            Rename
          </DropdownMenuItem>
        )}
        {can.canDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => actions.onDelete(doc)}>
              <Trash2 />
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function DocumentCard({
  doc,
  owner,
  actions,
  showAccess,
}: {
  doc: DocumentSummary;
  owner: string;
  actions: Actions;
  showAccess?: boolean;
}) {
  return (
    <li className="stock-lift group relative flex min-w-0 flex-col rounded-[var(--radius-panel)] border border-rule bg-cotton p-4 shadow-[var(--cast-stock)] sm:p-5">
      <div className="flex items-start justify-between">
        <FileIcon id={doc.id} className="size-9 sm:size-10" />
        <DocActions doc={doc} actions={actions} className="-mt-1 -mr-1.5" />
      </div>
      <Link
        href={`/documents/${doc.id}`}
        className="mt-4 truncate text-[0.9375rem] font-[590] text-ink outline-none after:absolute after:inset-0 after:rounded-[var(--radius-panel)] focus-visible:after:outline-2 focus-visible:after:outline-[var(--color-focus)] sm:text-base"
      >
        {doc.title}
      </Link>
      <span className="mt-1">
        <Meta owner={owner} iso={doc.updatedAt} />
      </span>
      {showAccess && <Access role={doc.role} className="mt-3" />}
    </li>
  );
}

function DocumentRow({ doc, owner, actions }: { doc: DocumentSummary; owner: string; actions: Actions }) {
  return (
    <li className="group relative grid grid-cols-[minmax(0,1fr)_auto_2.25rem] items-center gap-3 px-4 py-3.5 transition-colors duration-[var(--dur-micro)] hover:bg-paper sm:px-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,13rem)_9.5rem_10rem_2.5rem] lg:gap-4 lg:px-6">
      <div className="flex min-w-0 items-center gap-3.5">
        <FileIcon id={doc.id} />
        <div className="min-w-0">
          <Link
            href={`/documents/${doc.id}`}
            className="block truncate text-[0.9375rem] font-medium text-ink outline-none after:absolute after:inset-0 focus-visible:underline sm:text-base"
          >
            {doc.title}
          </Link>
          <span className="mt-0.5 block lg:hidden">
            <Meta owner={owner} iso={doc.updatedAt} />
          </span>
        </div>
      </div>
      <div className="hidden min-w-0 items-center gap-3 lg:flex">
        <PersonAvatar person={doc.owner} />
        <span className="truncate text-[0.9375rem] text-ink-2">{owner}</span>
      </div>
      <Access role={doc.role} className="text-[0.8125rem] sm:text-sm lg:text-[0.9375rem]" />
      <RelativeTime iso={doc.updatedAt} className="hidden text-[0.9375rem] text-ink-3 lg:block" />
      <div className="flex justify-end">
        <DocActions doc={doc} actions={actions} />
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
      <div className="rounded-[var(--radius-panel)] border border-dashed border-rule-2 bg-cotton px-6 py-16 text-center">
        <span className="mx-auto mb-4 flex size-11 items-center justify-center rounded-full bg-blue-soft text-blue">
          <Users className="size-5" />
        </span>
        <p className="text-[0.9375rem] font-medium text-ink">{title}</p>
        <p className="mx-auto mt-1 max-w-xs text-sm text-ink-3">
          When a teammate shares a document with your email, it will appear here.
        </p>
      </div>
    );
  }
  return (
    <div className="grid gap-8 rounded-[var(--radius-panel)] border border-rule bg-cotton p-6 shadow-[var(--cast-stock)] sm:p-10 md:grid-cols-2 md:items-center">
      <div>
        <h2 className="text-xl font-[590] text-ink">{title}</h2>
        <p className="mt-2 max-w-sm text-sm text-ink-2">
          Start from a blank page, or bring in an existing Markdown or text file — formatting comes with it.
        </p>
        <Button className="mt-6" onClick={onCreate} disabled={creating}>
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
          {error && <p className="text-xs text-error">{error}</p>}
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
