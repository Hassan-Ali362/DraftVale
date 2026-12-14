import { Logo } from "@/components/brand/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <main className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-sm">{children}</div>
        </div>
        <p className="text-xs text-muted-foreground">Built for the Ajaia product engineering assessment.</p>
      </main>
      <aside
        aria-hidden="true"
        className="relative hidden overflow-hidden border-l bg-[oklch(0.955_0.01_165)] lg:block"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,oklch(0.99_0.01_160/0.9),transparent_55%)]" />
        <div className="relative flex h-full flex-col justify-center px-16">
          <p className="max-w-md font-serif text-[2rem] leading-[1.2] tracking-tight text-[oklch(0.27_0.04_168)]">
            Write clearly. Share deliberately. Keep every word where you left it.
          </p>
          <div className="mt-12 max-w-md rotate-[-1.5deg] rounded-lg border bg-card p-7 shadow-[var(--shadow-pop)]">
            <div className="mb-5 flex items-center justify-between">
              <span className="h-2.5 w-28 rounded-full bg-foreground/80" />
              <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium text-accent-foreground">
                Saved
              </span>
            </div>
            <div className="space-y-2.5">
              <span className="block h-2 w-full rounded-full bg-muted-foreground/20" />
              <span className="block h-2 w-11/12 rounded-full bg-muted-foreground/20" />
              <span className="block h-2 w-4/5 rounded-full bg-muted-foreground/20" />
            </div>
            <div className="mt-6 space-y-2 pl-4">
              {[0.75, 0.6, 0.68].map((w, i) => (
                <div key={i} className="flex items-center gap-2.5">
                  <span className="size-1.5 rounded-full bg-primary/60" />
                  <span className="block h-2 rounded-full bg-muted-foreground/20" style={{ width: `${w * 100}%` }} />
                </div>
              ))}
            </div>
            <div className="mt-7 flex items-center gap-2 border-t pt-4">
              <span className="flex size-6 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">A</span>
              <span className="-ml-3.5 flex size-6 items-center justify-center rounded-full border-2 border-card bg-[oklch(0.7_0.08_60)] text-[10px] font-semibold text-white">M</span>
              <span className="text-xs text-muted-foreground">Shared with Maya · Can edit</span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
