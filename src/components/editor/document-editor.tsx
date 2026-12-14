"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Eye, Loader2, MoreHorizontal, RefreshCw, Trash2 } from "lucide-react";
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
import { ShareDialog } from "./share-dialog";
import { api, ApiError } from "@/lib/api/client";
import { Autosaver, SaveConflictError, type SavePayload, type SaveStatus } from "@/lib/autosave";
import { capabilitiesFor, roleLabel } from "@/lib/documents/permissions";
import { MAX_TITLE_LENGTH } from "@/lib/documents/schema";
import type { DocumentDetail } from "@/lib/documents/types";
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

  const [saver] = useState(
    () =>
      new Autosaver(
        async (payload: SavePayload, baseVersion: number) => {
          try {
            return await api.updateDocument(doc.id, { ...payload, baseVersion });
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
        class: "dv-prose min-h-[56vh] pb-24",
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

  return (
    <div className="desk flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-rule bg-paper">
        <div className="flex h-14 items-center gap-2 px-3 sm:gap-3 sm:px-4">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" asChild>
                <Link href="/documents" onClick={goBack} aria-label="Back to documents">
                  {leaving ? <Loader2 className="animate-spin" /> : <ArrowLeft />}
                </Link>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Back to documents</TooltipContent>
          </Tooltip>

          <div className="min-w-0 flex-1">
            {can.canRename && status !== "conflict" ? (
              <input
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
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
                className="w-full truncate rounded-[var(--radius-input)] bg-transparent px-2 py-1.5 text-[0.975rem] font-medium text-ink transition-[background-color,box-shadow] duration-[var(--dur-micro)] outline-none hover:bg-paper-2 focus:bg-cotton focus:shadow-[var(--press-groove)] focus-visible:outline-none"
              />
            ) : (
              <h1 className="max-w-none truncate px-2 text-[0.975rem] font-medium tracking-normal text-ink">{title}</h1>
            )}
          </div>

          {can.canEdit && <SaveIndicator status={status} onRetry={() => void saver.flush()} />}

          {shared && (
            <span className="hidden items-center gap-2 text-xs text-ink-2 md:flex">
              <PersonAvatar person={doc.owner} size="sm" />
              <span>Owned by {personName(doc.owner)}</span>
              <span className="inline-flex h-5 items-center rounded-[4px] border border-rule-2 px-1.5 text-[11px] font-medium text-ink-2">
                {roleLabel(doc.role)}
              </span>
            </span>
          )}

          {can.canShare && <ShareDialog documentId={doc.id} title={title || doc.title} owner={doc.owner} />}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Document details">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel className="space-y-1 font-normal">
                <span className="block text-xs text-muted-foreground">Owner</span>
                <span className="block truncate text-sm">
                  {shared ? `${personName(doc.owner)} (${doc.owner.email})` : "You"}
                </span>
                <span className="block pt-1 text-xs text-muted-foreground">Created {fullDate(doc.createdAt)}</span>
                <span className="block text-xs text-muted-foreground">Your access: {roleLabel(doc.role)}</span>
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
      </header>

      <AnimatePresence>
        {problem && (
          <motion.div
            role="alert"
            initial={reduce ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="border-b border-error/25 bg-paper-2"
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

      <div className="sticky top-14 z-20 flex justify-center px-3 pt-4 pb-2">
        {can.canEdit && status !== "conflict" ? (
          editor ? (
            <EditorToolbar editor={editor} />
          ) : (
            <div className="stock-flat h-11 w-full max-w-[36rem] rounded-[var(--radius-card)]" />
          )
        ) : (
          <p className="stock-flat flex items-center gap-2 rounded-[var(--radius-card)] px-3.5 py-2 text-xs text-ink-2">
            <Eye className="size-3.5" />
            {status === "conflict" ? "Editing paused" : `View only. ${personName(doc.owner)} gave you read access.`}
          </p>
        )}
      </div>

      <main className="flex-1 px-0 pt-3 pb-16 sm:px-6 sm:pt-6">
        {/* The signature: the document is a cotton sheet lying on the desk. */}
        <article className="stock sheet-enter mx-auto min-h-[calc(100dvh-10rem)] w-full max-w-[50rem] px-6 pt-10 pb-6 sm:rounded-[var(--radius-stock)] sm:px-16 sm:pt-16 lg:px-20">
          {editor ? (
            <EditorContent editor={editor} />
          ) : (
            <div className="space-y-3" aria-hidden="true">
              <div className="h-7 w-2/3 animate-pulse rounded bg-paper-2" />
              <div className="h-4 w-full animate-pulse rounded bg-paper-2" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-paper-2" />
            </div>
          )}
        </article>
      </main>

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
