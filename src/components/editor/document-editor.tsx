"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ChevronRight, Eye, Loader2, MoreHorizontal, RefreshCw, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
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
import { EditorToolbar } from "./toolbar";
import { SaveIndicator } from "./save-indicator";
import { SharePanel, useIsDesktop } from "./share-panel";
import { LogoMark } from "@/components/brand/logo";
import { RelativeTime } from "@/components/documents/relative-time";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api/client";
import { Autosaver, SaveConflictError, type SavePayload, type SaveStatus } from "@/lib/autosave";
import { capabilitiesFor, roleLabel } from "@/lib/documents/permissions";
import { MAX_TITLE_LENGTH } from "@/lib/documents/schema";
import type { Collaborator, DocumentDetail } from "@/lib/documents/types";
import { fullDate, personName } from "@/lib/format";

export function DocumentEditor({ doc }: { doc: DocumentDetail }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const can = capabilitiesFor(doc.role);
  const [title, setTitle] = useState(doc.title);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [problem, setProblem] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [collaborators, setCollaborators] = useState<Collaborator[] | null>(null);
  const [editedAt, setEditedAt] = useState(doc.updatedAt);
  const desktop = useIsDesktop();

  const [saver] = useState(
    () =>
      new Autosaver(
        async (payload: SavePayload, baseVersion: number) => {
          try {
            const result = await api.updateDocument(doc.id, { ...payload, baseVersion });
            setEditedAt(result.updatedAt);
            return result;
          } catch (err) {
            if (err instanceof ApiError && err.status === 409) throw new SaveConflictError(err.message);
            if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
              throw new SaveConflictError("You no longer have permission to edit this document.");
            }
            throw err;
          }
        },
        doc.version,
        { title: doc.title, content: doc.content },
        {
          onStatus: (next, info) => {
            setStatus(next);
            setProblem(next === "conflict" ? (info.error ?? "This document changed elsewhere.") : null);
          },
        },
      ),
  );

  const editor = useEditor({
    immediatelyRender: false,
    editable: can.canEdit,
    content: doc.content,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: !can.canEdit, autolink: true, defaultProtocol: "https" },
      }),
      Placeholder.configure({ placeholder: "Start writing, or type # for a heading…" }),
    ],
    editorProps: {
      attributes: {
        class: "dv-prose min-h-[40vh] pb-16",
        "aria-label": "Document content",
        "aria-multiline": "true",
        role: "textbox",
        ...(can.canEdit ? {} : { "aria-readonly": "true" }),
      },
    },
    // Only user-editable sessions save. (Schema normalization, e.g. the trailing
    // paragraph StarterKit appends, can emit updates even in read-only mode.)
    onUpdate: ({ editor: e }) => {
      if (e.isEditable) saver.update({ content: e.getJSON() });
    },
  });

  // Owners see who has access (header avatars and the share panel). Only owners
  // may list collaborators, so other roles skip the request.
  useEffect(() => {
    if (!can.canShare) return;
    let cancelled = false;
    api
      .listCollaborators(doc.id)
      .then((r) => !cancelled && setCollaborators(r.collaborators))
      .catch(() => !cancelled && setCollaborators([]));
    return () => {
      cancelled = true;
    };
  }, [can.canShare, doc.id]);

  // Lock the editor once a save conflict/revocation happens, so no edits are silently lost.
  useEffect(() => {
    if (editor && status === "conflict") editor.setEditable(false);
  }, [editor, status]);

  // Warn before closing the tab with unconfirmed edits; best-effort keepalive save on unload.
  const versionRef = useRef(saver);
  useEffect(() => {
    const s = versionRef.current;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (s.isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const onPageHide = () => {
      const pending = s.pendingPayload;
      if (!pending) return;
      void fetch(`/api/documents/${doc.id}`, {
        method: "PATCH",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...pending, baseVersion: s.version }),
      });
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("pagehide", onPageHide);
      // Leaving via client-side navigation: push anything pending.
      void s.flush();
    };
  }, [doc.id]);

  // Ctrl/Cmd+S saves immediately instead of opening the browser's save dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saver.flush();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saver]);

  const onTitleChange = (value: string) => {
    setTitle(value);
    if (value.trim()) saver.update({ title: value.trim() });
  };

  const goBack = useCallback(
    async (e?: React.MouseEvent) => {
      e?.preventDefault();
      setLeaving(true);
      await saver.flush();
      if (saver.isDirty) {
        setLeaving(false);
        setConfirmLeave(true);
        return;
      }
      router.push("/documents");
      router.refresh();
    },
    [router, saver],
  );

  async function onDelete() {
    setDeleting(true);
    try {
      await api.deleteDocument(doc.id);
      toast.success(`Deleted “${title || doc.title}”`);
      router.push("/documents");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't delete");
      setDeleting(false);
    }
  }

  const shared = doc.role !== "owner";
  const displayTitle = title.trim() || "Untitled";
  const people = [
    doc.owner,
    ...(collaborators ?? []).map((c) => ({ id: c.userId, email: c.email, displayName: c.displayName })),
  ];
  const panelDocked = desktop && shareOpen;
  const editing = can.canEdit && status !== "conflict";

  return (
    <div className="flex min-h-dvh flex-col bg-cotton sm:bg-desk">
      <header className="sticky top-0 z-40 border-b border-rule bg-cotton">
        <div className="flex h-[3.75rem] items-center gap-2 px-2 sm:h-[4.5rem] sm:gap-3 sm:px-5 lg:px-6">
          <Link
            href="/documents"
            onClick={goBack}
            aria-label="DraftVale home"
            className="hidden rounded-lg p-1 sm:block"
          >
            <LogoMark className="size-9" />
          </Link>
          <span className="hidden h-7 w-px bg-rule sm:block" aria-hidden="true" />

          <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1 sm:gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  href="/documents"
                  onClick={goBack}
                  aria-label="Back to documents"
                  className="flex h-10 shrink-0 items-center gap-2 rounded-[var(--radius-button)] px-2.5 text-[0.9375rem] text-ink-3 transition-colors duration-[var(--dur-micro)] hover:bg-paper-2 hover:text-ink"
                >
                  {leaving ? <Loader2 className="size-[18px] animate-spin" /> : <ArrowLeft className="size-[18px]" />}
                  <span className="hidden md:inline">Documents</span>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="bottom">Back to documents</TooltipContent>
            </Tooltip>
            <ChevronRight className="hidden size-4 shrink-0 text-ink-3 md:block" aria-hidden="true" />
            <span aria-current="page" className="truncate text-[0.9375rem] font-[590] text-ink">
              {displayTitle}
            </span>
          </nav>

          {can.canEdit && <SaveIndicator status={status} onRetry={() => void saver.flush()} />}

          {can.canShare && people.length > 1 && (
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              aria-label={`${people.length} people have access`}
              className="hidden items-center rounded-full pl-1 sm:flex"
            >
              {people.slice(0, 3).reverse().map((p) => (
                <PersonAvatar key={p.id} person={p} className="-ml-2 size-9 text-[0.8125rem] ring-2 ring-cotton" />
              ))}
              {people.length > 3 && (
                <span className="-ml-2 flex size-9 items-center justify-center rounded-full bg-paper-2 text-xs font-medium text-ink-2 ring-2 ring-cotton">
                  +{people.length - 3}
                </span>
              )}
            </button>
          )}

          {can.canShare && (
            <Button
              onClick={() => setShareOpen((o) => !o)}
              aria-expanded={shareOpen}
              className="h-10 px-4 sm:h-11 sm:px-5 sm:text-[0.9375rem]"
            >
              <UserPlus className="hidden size-[18px] sm:block" />
              Share
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Document details" className="text-ink-2">
                <MoreHorizontal className="size-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="space-y-1 font-normal">
                <span className="block text-xs text-ink-3">Owner</span>
                <span className="block truncate text-sm text-ink">
                  {shared ? `${personName(doc.owner)} (${doc.owner.email})` : "You"}
                </span>
                <span className="block pt-1 text-xs text-ink-3">Created {fullDate(doc.createdAt)}</span>
                <span className="block text-xs text-ink-3">Your access: {roleLabel(doc.role)}</span>
              </DropdownMenuLabel>
              {can.canDelete && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
                    <Trash2 />
                    Delete document
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Phones: the formatting bar sits under the header, full width. */}
        {editing && editor && (
          <div className="border-t border-rule px-2 py-1.5 sm:hidden">
            <EditorToolbar editor={editor} variant="compact" />
          </div>
        )}
      </header>

      <AnimatePresence>
        {problem && (
          <motion.div
            role="alert"
            initial={reduce ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="border-b border-error/20 bg-error-soft"
          >
            <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
              <span className="flex-1 text-error">
                {problem} Your latest edits were not saved; copy anything you need before reloading.
              </span>
              <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
                <RefreshCw />
                Reload
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className={cn(
          "flex flex-1 flex-col transition-[padding] duration-[var(--dur-short)] ease-[var(--ease-out)]",
          panelDocked && "lg:pr-[360px]",
        )}
      >
        <div
          className={cn(
            "z-20 justify-center px-4 pb-3 sm:sticky sm:top-[4.5rem] sm:pt-6",
            editing ? "hidden sm:flex" : "flex pt-4",
          )}
        >
          {editing ? (
            editor ? (
              <EditorToolbar editor={editor} variant="floating" />
            ) : (
              <div className="h-[3.25rem] w-full max-w-[36rem] rounded-[var(--radius-panel)] border border-rule bg-cotton" />
            )
          ) : (
            <ReadOnlyNotice conflict={status === "conflict"} owner={personName(doc.owner)} />
          )}
        </div>

        <main className="flex-1 pb-16 sm:px-6 sm:pt-4 sm:pb-20">
          <article className="sheet-enter mx-auto min-h-[calc(100dvh-12rem)] w-full max-w-[816px] bg-cotton px-5 pt-8 pb-10 sm:rounded-[var(--radius-panel)] sm:border sm:border-rule sm:px-12 sm:pt-16 sm:shadow-[var(--cast-stock)] lg:px-[68px]">
            {can.canRename && status !== "conflict" ? (
              <textarea
                value={title}
                rows={1}
                onChange={(e) => onTitleChange(e.target.value.replace(/\n/g, " "))}
                onBlur={() => {
                  if (!title.trim()) onTitleChange("Untitled");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    editor?.commands.focus("start");
                  }
                }}
                maxLength={MAX_TITLE_LENGTH}
                aria-label="Document title"
                placeholder="Untitled"
                className="block w-full resize-none bg-transparent text-[2rem] leading-[1.15] font-[640] tracking-[-0.03em] text-ink outline-none [field-sizing:content] placeholder:text-ink-3/60 sm:text-[2.5rem]"
              />
            ) : (
              <h1 className="max-w-none text-[2rem] leading-[1.15] font-[640] tracking-[-0.03em] text-ink sm:text-[2.5rem]">
                {displayTitle}
              </h1>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-3 sm:mt-5">
              <PersonAvatar person={doc.owner} className="size-7 text-[0.6875rem]" />
              <span className="font-medium text-ink-2">{personName(doc.owner)}</span>
              <span aria-hidden="true">·</span>
              <span>
                Edited <RelativeTime iso={editedAt} />
              </span>
            </div>
            <hr className="mt-6 mb-7 border-rule sm:mt-7 sm:mb-8" />

            {editor ? (
              <EditorContent editor={editor} />
            ) : (
              <div className="space-y-3" aria-hidden="true">
                <div className="h-4 w-full animate-pulse rounded bg-paper-2" />
                <div className="h-4 w-5/6 animate-pulse rounded bg-paper-2" />
                <div className="h-4 w-4/6 animate-pulse rounded bg-paper-2" />
              </div>
            )}
          </article>
        </main>
      </div>

      {can.canShare && (
        <SharePanel
          open={shareOpen}
          onOpenChange={setShareOpen}
          documentId={doc.id}
          owner={doc.owner}
          collaborators={collaborators}
          setCollaborators={setCollaborators}
        />
      )}

      <Dialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Your latest changes aren&apos;t saved</DialogTitle>
            <DialogDescription>
              We couldn&apos;t reach the server. If you leave now, edits since the last save will be lost.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => router.push("/documents")}>
              Leave anyway
            </Button>
            <Button
              onClick={async () => {
                setConfirmLeave(false);
                await goBack();
              }}
            >
              Try saving again
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this document?</DialogTitle>
            <DialogDescription>
              It will be removed for you and everyone it&apos;s shared with. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={onDelete} disabled={deleting}>
              {deleting && <Loader2 className="animate-spin" />}
              Delete document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReadOnlyNotice({ conflict, owner }: { conflict: boolean; owner: string }) {
  return (
    <p className="flex items-center gap-2 rounded-full border border-rule bg-cotton px-4 py-2 text-sm text-ink-2 shadow-[var(--cast-stock)]">
      <Eye className="size-4 text-ink-3" aria-hidden="true" />
      {conflict ? "Editing paused" : `View only. ${owner} gave you read access.`}
    </p>
  );
}
