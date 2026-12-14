import { cn } from "@/lib/utils";
import { initials, personName } from "@/lib/format";

const TONES = [
  "bg-[oklch(0.9_0.04_168)] text-[oklch(0.32_0.06_168)]",
  "bg-[oklch(0.91_0.04_60)] text-[oklch(0.38_0.07_55)]",
  "bg-[oklch(0.91_0.035_260)] text-[oklch(0.36_0.08_260)]",
  "bg-[oklch(0.91_0.04_20)] text-[oklch(0.4_0.09_25)]",
  "bg-[oklch(0.92_0.04_110)] text-[oklch(0.38_0.06_115)]",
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
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold",
        size === "sm" ? "size-5 text-[9px]" : "size-7 text-[11px]",
        tone(person.id),
        className,
      )}
    >
      {initials(person)}
    </span>
  );
}
