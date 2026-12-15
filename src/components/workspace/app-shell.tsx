"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronDown, LogOut, Search, X } from "lucide-react";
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
import { PersonAvatar } from "./person-avatar";
import { personName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CurrentUser } from "@/lib/session";

/** The header search filters the document list rendered below it. */
const SearchContext = createContext<{ query: string; setQuery: (q: string) => void }>({
  query: "",
  setQuery: () => {},
});
export const useDocumentSearch = () => useContext(SearchContext);

const noSubscribe = () => () => {};
/** Platform is only known in the browser; the server renders the Ctrl variant. */
function useIsMac() {
  return useSyncExternalStore(noSubscribe, () => /Mac|iPhone|iPad/.test(navigator.platform), () => false);
}

function SearchField({ inputRef, className, autoFocus }: { inputRef?: React.Ref<HTMLInputElement>; className?: string; autoFocus?: boolean }) {
  const { query, setQuery } = useDocumentSearch();
  const isMac = useIsMac();
  return (
    <div className={cn("relative", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-3"
        strokeWidth={1.75}
      />
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && (setQuery(""), e.currentTarget.blur())}
        placeholder="Search by title or owner"
        aria-label="Search documents"
        autoFocus={autoFocus}
        className="h-10 w-full rounded-[var(--radius-input)] border border-rule-2 bg-cotton pr-16 pl-10 text-sm text-ink transition-[border-color,box-shadow] duration-[var(--dur-micro)] outline-none placeholder:text-[#7d879a] hover:border-[#b9c2d0] focus-visible:border-blue focus-visible:shadow-[0_0_0_3px_rgb(49_87_223/0.15)] [&::-webkit-search-cancel-button]:hidden"
      />
      <kbd className="kbd pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 sm:inline-flex" aria-hidden="true">
        {isMac ? "⌘" : "Ctrl"} K
      </kbd>
    </div>
  );
}

function UserMenu({ user }: { user: CurrentUser }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex items-center gap-2.5 rounded-full p-1 transition-colors duration-[var(--dur-micro)] hover:bg-paper-2 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] sm:rounded-[var(--radius-button)] sm:py-1 sm:pr-2.5 sm:pl-1"
          aria-label={`Account: ${personName(user)}`}
        >
          <PersonAvatar person={user} className="size-9 text-[0.8125rem]" />
          <span className="hidden max-w-[10rem] truncate text-[0.9375rem] font-medium text-ink md:block">
            {personName(user)}
          </span>
          <ChevronDown className="hidden size-4 text-ink-3 md:block" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate text-sm font-medium text-ink">{personName(user)}</span>
          <span className="block truncate text-xs text-ink-3">{user.email}</span>
        </DropdownMenuLabel>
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
  );
}

export function AppShell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
  const [query, setQuery] = useState("");
  const [mobileSearch, setMobileSearch] = useState(false);
  const desktopSearch = useRef<HTMLInputElement>(null);

  // Ctrl/Cmd+K jumps to search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.matchMedia("(min-width: 768px)").matches) desktopSearch.current?.focus();
        else setMobileSearch(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <SearchContext.Provider value={{ query, setQuery }}>
      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 border-b border-rule bg-cotton">
          <div className="mx-auto grid h-16 max-w-[90rem] grid-cols-[1fr_auto] items-center gap-4 px-4 sm:px-6 md:h-[4.5rem] md:grid-cols-[1fr_minmax(0,28rem)_1fr] lg:px-12">
            <Link href="/documents" className="justify-self-start rounded-lg" aria-label="DraftVale home">
              <Logo />
            </Link>
            <SearchField inputRef={desktopSearch} className="hidden md:block" />
            <div className="flex items-center justify-self-end gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label={mobileSearch ? "Close search" : "Search documents"}
                aria-expanded={mobileSearch}
                onClick={() => {
                  setMobileSearch((v) => !v);
                  if (mobileSearch) setQuery("");
                }}
              >
                {mobileSearch ? <X className="size-5" /> : <Search className="size-5" strokeWidth={1.75} />}
              </Button>
              <UserMenu user={user} />
            </div>
          </div>
          {mobileSearch && (
            <div className="border-t border-rule px-4 py-3 md:hidden">
              <SearchField autoFocus />
            </div>
          )}
        </header>
        {children}
      </div>
    </SearchContext.Provider>
  );
}
