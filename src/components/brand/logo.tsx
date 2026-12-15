import { cn } from "@/lib/utils";

/** DraftVale mark: two folded sheets meeting at a crease, forming a "V". */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <path d="M3.5 6.5 14 11l2 17-8.2-5.6z" fill="#8ea8ff" />
      <path d="M9.5 3.5 16 9.5V28l-4.6-7.4z" fill="#5c7ef5" />
      <path d="M28.5 5 18 10l-2 18 8.4-6z" fill="#3157df" />
    </svg>
  );
}

export function Logo({ className, size = "md" }: { className?: string; size?: "md" | "lg" }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark className={size === "lg" ? "size-9" : undefined} />
      <span
        className={cn(
          "font-[640] tracking-[-0.03em] text-ink",
          size === "lg" ? "text-[1.5rem]" : "text-[1.3125rem]",
        )}
      >
        DraftVale
      </span>
    </span>
  );
}
