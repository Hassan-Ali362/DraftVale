import { cn } from "@/lib/utils";
import { initials, personName } from "@/lib/format";

const TONES = [
  "bg-[var(--color-tone-clay)] text-[var(--color-tone-clay-ink)]",
  "bg-[var(--color-tone-sage)] text-[var(--color-tone-sage-ink)]",
  "bg-[var(--color-tone-slate)] text-[var(--color-tone-slate-ink)]",
  "bg-[var(--color-tone-sand)] text-[var(--color-tone-sand-ink)]",
];

function tone(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

export function PersonAvatar({
  person,
  size = "md",
  className,
}: {
  person: { id: string; email: string; displayName: string | null };
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      title={personName(person)}
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold shadow-[inset_0_0_0_1px_oklch(var(--shade)/0.08)]",
        size === "sm" ? "size-5 text-[9px]" : "size-7 text-[11px]",
        tone(person.id),
        className,
      )}
    >
      {initials(person)}
    </span>
  );
}
