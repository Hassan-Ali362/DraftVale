import { cn } from "@/lib/utils";

/** Ajaia mark: a folded page whose fold forms an "A" stroke. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7", className)}>
      <rect width="32" height="32" rx="8" fill="var(--primary)" />
      <path d="M10 23 L16 8.5 L22 23" fill="none" stroke="var(--primary-foreground)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12.6 17.5 H19.4" stroke="var(--primary-foreground)" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-[0.95rem] font-semibold tracking-tight">
        Ajaia <span className="font-normal text-muted-foreground">Workspace</span>
      </span>
    </span>
  );
}
