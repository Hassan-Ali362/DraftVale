"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Loader2, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PersonAvatar } from "@/components/workspace/person-avatar";
import { api } from "@/lib/api/client";
import { shareSchema } from "@/lib/documents/schema";
import type { Collaborator, Permission, PersonSummary } from "@/lib/documents/types";
import { personName } from "@/lib/format";

function PermissionSelect({
  value,
  onChange,
  disabled,
  label,
}: {
  value: Permission;
  onChange: (p: Permission) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Permission)} disabled={disabled}>
      <SelectTrigger size="sm" aria-label={label} className="w-[7.5rem] shrink-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        <SelectItem value="viewer">Can view</SelectItem>
        <SelectItem value="editor">Can edit</SelectItem>
      </SelectContent>
    </Select>
  );
}

export function ShareDialog({ documentId, title, owner }: { documentId: string; title: string; owner: PersonSummary }) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [collaborators, setCollaborators] = useState<Collaborator[] | null>(null);
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<Permission>("editor");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyUser, setBusyUser] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    api
      .listCollaborators(documentId)
      .then((r) => !cancelled && setCollaborators(r.collaborators))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [open, documentId]);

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
    <Dialog open={open} onOpenChange={(o) => (setOpen(o), setError(null))}>
      <DialogTrigger asChild>
        <Button size="sm" className="h-8">
          <Share2 />
          <span className="hidden sm:inline">Share</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-5 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="truncate pr-6">Share “{title}”</DialogTitle>
          <DialogDescription>Invite people who have an Ajaia Workspace account.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onInvite} className="space-y-2" noValidate>
          <div className="flex gap-2">
            <Input
              type="email"
              value={email}
              onChange={(e) => (setEmail(e.target.value), setError(null))}
              placeholder="name@company.com"
              aria-label="Email address"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "share-error" : undefined}
              autoComplete="off"
              className="h-9 min-w-0 flex-1"
            />
            <PermissionSelect value={permission} onChange={setPermission} label="Permission for new person" />
            <Button type="submit" className="h-9" disabled={submitting || !email.trim()}>
              {submitting && <Loader2 className="animate-spin" />}
              Invite
            </Button>
          </div>
          {error && (
            <p id="share-error" role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
        </form>

        <div>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">People with access</h3>
          <ul className="-mx-2 max-h-72 space-y-0.5 overflow-y-auto">
            <li className="flex items-center gap-3 rounded-md px-2 py-2">
              <PersonAvatar person={owner} />
              <PersonLine person={owner} suffix="(you)" />
              <span className="pr-2 text-xs text-muted-foreground">Owner</span>
            </li>
            {collaborators === null ? (
              <li className="flex items-center gap-3 px-2 py-2">
                <Skeleton className="size-7 rounded-full" />
                <Skeleton className="h-4 w-40" />
              </li>
            ) : (
              <AnimatePresence initial={false}>
                {collaborators.map((c) => (
                  <motion.li
                    key={c.userId}
                    layout={!reduce}
                    initial={reduce ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-muted/50"
                  >
                    <PersonAvatar person={{ id: c.userId, email: c.email, displayName: c.displayName }} />
                    <PersonLine person={c} />
                    {busyUser === c.userId && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
                    <PermissionSelect
                      value={c.permission}
                      onChange={(p) => change(c.userId, p)}
                      disabled={busyUser === c.userId}
                      label={`Permission for ${personName(c)}`}
                    />
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => revoke(c)}
                          disabled={busyUser === c.userId}
                          aria-label={`Remove access for ${personName(c)}`}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <X />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Remove access</TooltipContent>
                    </Tooltip>
                  </motion.li>
                ))}
              </AnimatePresence>
            )}
          </ul>
          {collaborators?.length === 0 && (
            <p className="mt-1 text-sm text-muted-foreground">Only you can see this document.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PersonLine({ person, suffix }: { person: { displayName: string | null; email: string }; suffix?: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-medium">
        {personName(person)} {suffix && <span className="font-normal text-muted-foreground">{suffix}</span>}
      </span>
      <span className="block truncate text-xs text-muted-foreground">{person.email}</span>
    </span>
  );
}
