import { cn } from "@/lib/utils";
import { initials, personName } from "@/lib/format";

// Fixed tones, chosen by a stable hash of the person's id, so a person keeps
// the same colour everywhere.
const TONES = [
  "bg-[var(--color-tone-navy)] text-[var(--color-tone-navy-ink)]",
  "bg-[var(--color-tone-peach)] text-[var(--color-tone-peach-ink)]",
  "bg-[var(--color-tone-mint)] text-[var(--color-tone-mint-ink)]",
  "bg-[var(--color-tone-lilac)] text-[var(--color-tone-lilac-ink)]",
  "bg-[var(--color-tone-sky)] text-[var(--color-tone-sky-ink)]",
];

const SIZES = {
  sm: "size-6 text-[10px]",
  md: "size-8 text-xs",
  lg: "size-10 text-sm",
} as const;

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
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      title={personName(person)}
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold tracking-[-0.01em]",
        SIZES[size],
        tone(person.id),
        className,
      )}
    >
      {initials(person)}
    </span>
  );
}
