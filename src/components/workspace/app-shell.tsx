"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Clock3, FileText, Loader2, LogOut, Menu, Plus, Upload, Users, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ImportDialog } from "@/components/documents/import-dialog";
import { useCreateDocument } from "@/components/documents/use-create-document";
import { PersonAvatar } from "./person-avatar";
import { personName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CurrentUser } from "@/lib/session";

const NAV = [
  { view: "all", label: "All documents", icon: Clock3 },
  { view: "mine", label: "My documents", icon: FileText },
  { view: "shared", label: "Shared with me", icon: Users },
] as const;

function SidebarContent({ user, onNavigate }: { user: CurrentUser; onNavigate?: () => void }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const active = pathname === "/documents" ? (params.get("view") ?? "all") : null;
  const { create, creating } = useCreateDocument();
  const [importOpen, setImportOpen] = useState(false);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Link href="/documents" onClick={onNavigate} className="rounded-md" aria-label="DraftVale home">
          <Logo />
        </Link>
      </div>

      <div className="space-y-1.5 px-3 pt-1">
        <Button className="h-10 w-full justify-start" onClick={() => create()} disabled={creating}>
          {creating ? <Loader2 className="animate-spin" /> : <Plus />}
          New document
        </Button>
        <Button variant="ghost" className="h-9 w-full justify-start text-ink-2" onClick={() => setImportOpen(true)}>
          <Upload />
          Import file
        </Button>
      </div>

      <nav aria-label="Documents" className="mt-6 px-3">
        <p className="px-2.5 pb-2 text-xs font-medium text-ink-3">Library</p>
        <ul className="space-y-0.5">
          {NAV.map(({ view, label, icon: Icon }) => {
            const isActive = active === view;
            return (
              <li key={view}>
                <Link
                  href={view === "all" ? "/documents" : `/documents?view=${view}`}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-2.5 rounded-[var(--radius-input)] px-2.5 text-sm transition-[background-color,color,box-shadow] duration-[var(--dur-micro)]",
                    isActive
                      ? "stock-flat font-medium text-ink"
                      : "text-ink-2 hover:bg-paper-2/70 hover:text-ink",
                  )}
                >
                  <Icon className="size-4" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-auto border-t border-rule p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full items-center gap-2.5 rounded-[var(--radius-input)] p-2 text-left transition-colors duration-[var(--dur-micro)] hover:bg-paper-2/70">
              <PersonAvatar person={user} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{personName(user)}</span>
                <span className="block truncate text-xs text-ink-3">{user.email}</span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-56">
            <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{user.email}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <form action="/auth/signout" method="post">
              <DropdownMenuItem asChild>
                <button type="submit" className="w-full">
                  <LogOut />
                  Sign out
                </button>
              </DropdownMenuItem>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </div>
  );
}

export function AppShell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="flex min-h-dvh">
      <aside className="desk sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-rule lg:block">
        <SidebarContent user={user} />
      </aside>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-[oklch(var(--deep)/0.25)] lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
              className="desk fixed inset-y-0 left-0 z-50 w-72 border-r border-rule shadow-[var(--cast-stock-lift)] lg:hidden"
              initial={reduce ? { opacity: 0 } : { x: "-100%" }}
              animate={reduce ? { opacity: 1 } : { x: 0 }}
              exit={reduce ? { opacity: 0 } : { x: "-100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 40 }}
            >
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-3 right-3"
                onClick={() => setOpen(false)}
                aria-label="Close navigation"
                autoFocus
              >
                <X />
              </Button>
              <SidebarContent user={user} onNavigate={() => setOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="desk sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-rule px-4 lg:hidden">
          <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label="Open navigation">
            <Menu />
          </Button>
          <Logo />
        </header>
        {children}
      </div>
    </div>
  );
}
