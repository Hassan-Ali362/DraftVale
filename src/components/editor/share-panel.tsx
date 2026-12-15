"use client";

import { useState, useSyncExternalStore } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Eye, Loader2, Lock, Mail, Pencil, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PersonAvatar } from "@/components/workspace/person-avatar";
import { api } from "@/lib/api/client";
import { shareSchema } from "@/lib/documents/schema";
import type { Collaborator, Permission, PersonSummary } from "@/lib/documents/types";
import { personName } from "@/lib/format";
import { cn } from "@/lib/utils";

const DESKTOP = "(min-width: 1024px)";
function subscribeDesktop(cb: () => void) {
  const mq = window.matchMedia(DESKTOP);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
/** True on wide screens, where the panel docks beside the page instead of covering it. */
export function useIsDesktop() {
  return useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP).matches, () => false);
}

export function SharePanel({
  open,
  onOpenChange,
  documentId,
  owner,
  collaborators,
  setCollaborators,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  owner: PersonSummary;
  collaborators: Collaborator[] | null;
  setCollaborators: (c: Collaborator[]) => void;
}) {
  const desktop = useIsDesktop();
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<Permission>("editor");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyUser, setBusyUser] = useState<string | null>(null);

  async function onInvite(e: React.FormEvent) {
    e.preventDefault();
    const parsed = shareSchema.safeParse({ email, permission });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    if (parsed.data.email === owner.email) return setError("That's you — you already own this document.");
    setSubmitting(true);
    setError(null);
    try {
      const r = await api.share(documentId, parsed.data.email, parsed.data.permission);
      setCollaborators(r.collaborators);
      setEmail("");
      toast.success(`Shared with ${parsed.data.email}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't share");
    } finally {
      setSubmitting(false);
    }
  }

  async function change(userId: string, next: Permission) {
    setBusyUser(userId);
    try {
      setCollaborators((await api.updateShare(documentId, userId, next)).collaborators);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't update access");
    } finally {
      setBusyUser(null);
    }
  }

  async function revoke(c: Collaborator) {
    setBusyUser(c.userId);
    try {
      setCollaborators((await api.revokeShare(documentId, c.userId)).collaborators);
      toast.success(`Removed ${personName(c)}'s access`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't remove access");
    } finally {
      setBusyUser(null);
    }
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => (onOpenChange(o), setError(null))} modal={!desktop}>
      <DialogPrimitive.Portal>
        {!desktop && (
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[rgb(var(--deep)/0.32)] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        )}
        <DialogPrimitive.Content
          // Docked on desktop: clicking the document must not close the panel.
          onInteractOutside={(e) => desktop && e.preventDefault()}
          className={cn(
            "fixed right-0 bottom-0 z-50 flex w-full flex-col border-l border-rule bg-cotton outline-none data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=open]:duration-200 data-[state=closed]:duration-150",
            desktop ? "top-[4.5rem] w-[360px]" : "top-0 max-w-[400px] shadow-[var(--cast-stock-lift)]",
          )}
        >
          <div className="flex items-center justify-between px-6 pt-6 pb-2">
            <DialogPrimitive.Title className="text-xl font-[640] tracking-[-0.02em] text-ink">Share document</DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close sharing" className="-mr-2 text-ink-3">
                <X className="size-5" />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className="sr-only">
            Invite people who already have a DraftVale account, and manage who can open this document.
          </DialogPrimitive.Description>

          <div className="flex-1 overflow-y-auto px-6 pb-6">
            <form onSubmit={onInvite} noValidate className="border-b border-rule pt-5 pb-7">
              <label htmlFor="share-email" className="text-sm font-medium text-ink">
                Invite by email
              </label>
              <div className="relative mt-2.5">
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-3"
                  strokeWidth={1.75}
                />
                <Input
                  id="share-email"
                  type="email"
                  value={email}
                  onChange={(e) => (setEmail(e.target.value), setError(null))}
                  placeholder="name@company.com"
                  aria-label="Email address"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "share-error" : undefined}
                  autoComplete="off"
                  className="h-11 pl-10"
                />
              </div>
              {error && (
                <p id="share-error" role="alert" className="mt-2 text-[0.8125rem] text-error">
                  {error}
                </p>
              )}
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Select value={permission} onValueChange={(v) => setPermission(v as Permission)}>
                  <SelectTrigger aria-label="Permission for new person" className="h-11 w-full justify-center gap-2 rounded-[var(--radius-button)] border-rule px-3 text-[0.9375rem] font-medium text-ink data-[size=default]:h-11">
                    {permission === "editor" ? <Pencil className="size-4 text-ink-2" /> : <Eye className="size-4 text-ink-2" />}
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="editor">Can edit</SelectItem>
                    <SelectItem value="viewer">Can view</SelectItem>
                  </SelectContent>
                </Select>
                <Button type="submit" className="h-11 text-[0.9375rem]" disabled={submitting || !email.trim()}>
                  {submitting ? <Loader2 className="animate-spin" /> : <UserPlus className="size-[18px]" />}
                  Invite
                </Button>
              </div>
            </form>

            <section className="border-b border-rule py-6" aria-labelledby="access-heading">
              <h3 id="access-heading" className="text-[0.9375rem] font-[590] text-ink">
                People with access
              </h3>
              <ul className="mt-4 space-y-4">
                <li className="flex items-center gap-3">
                  <PersonAvatar person={owner} size="lg" />
                  <PersonLine person={owner} suffix="(you)" />
                  <span className="text-sm text-ink-3">Owner</span>
                </li>
                {collaborators === null ? (
                  <li className="flex items-center gap-3">
                    <Skeleton className="size-10 rounded-full" />
                    <Skeleton className="h-4 w-40" />
                  </li>
                ) : (
                  collaborators.map((c) => (
                    <li key={c.userId} className="flex items-center gap-2">
                      <PersonAvatar person={{ id: c.userId, email: c.email, displayName: c.displayName }} size="lg" />
                      <span className="ml-1 min-w-0 flex-1">
                        <PersonLine person={c} />
                      </span>
                      {busyUser === c.userId && <Loader2 className="size-4 animate-spin text-ink-3" />}
                      <Select
                        value={c.permission}
                        onValueChange={(v) => change(c.userId, v as Permission)}
                        disabled={busyUser === c.userId}
                      >
                        <SelectTrigger
                          size="sm"
                          aria-label={`Permission for ${personName(c)}`}
                          className="shrink-0 gap-1 border-transparent bg-transparent px-2 text-sm text-ink hover:border-rule hover:bg-paper"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent align="end">
                          <SelectItem value="editor">Can edit</SelectItem>
                          <SelectItem value="viewer">Can view</SelectItem>
                        </SelectContent>
                      </Select>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => revoke(c)}
                            disabled={busyUser === c.userId}
                            aria-label={`Remove access for ${personName(c)}`}
                            className="-mr-2 size-8 text-ink-3 hover:bg-error-soft hover:text-error"
                          >
                            <X className="size-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Remove access</TooltipContent>
                      </Tooltip>
                    </li>
                  ))
                )}
              </ul>
            </section>

            <p className="flex items-start gap-3 pt-5 text-sm text-ink-3">
              <Lock className="mt-0.5 size-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {collaborators?.length === 0 ? "Only you can see this document." : "Only these people can open this document."}
            </p>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function PersonLine({ person, suffix }: { person: { displayName: string | null; email: string }; suffix?: string }) {
  return (
    <span className="block min-w-0 flex-1">
      <span className="block truncate text-[0.9375rem] font-medium text-ink">
        {personName(person)} {suffix && <span className="font-medium">{suffix}</span>}
      </span>
      <span className="block truncate text-[0.8125rem] text-ink-3">{person.email}</span>
    </span>
  );
}
