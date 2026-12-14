import { cn } from "@/lib/utils";

/** DraftVale mark: a cotton sheet with a folded corner; the fold's crease draws a "V". */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7 shrink-0", className)}>
      <rect width="32" height="32" rx="8" fill="var(--color-board)" />
      <path d="M9 7.5h9.5L23 12v12.5H9z" fill="var(--color-cotton)" />
      <path d="M18.5 7.5V12H23" fill="none" stroke="var(--color-rule-2)" strokeWidth="1.2" strokeLinejoin="round" />
      <path
        d="M12 15.5l4 5.5 4-5.5"
        fill="none"
        stroke="var(--color-board)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-[1.05rem] font-semibold tracking-[-0.02em] text-ink">DraftVale</span>
    </span>
  );
}
