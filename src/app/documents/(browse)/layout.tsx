import { Suspense } from "react";
import { AppShell } from "@/components/workspace/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/session";

export default function BrowseLayout({ children }: LayoutProps<"/documents">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  return <AppShell user={user}>{children}</AppShell>;
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh">
      <div className="desk hidden w-64 shrink-0 border-r border-rule p-4 lg:block">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="mt-6 h-8 w-full" />
        <Skeleton className="mt-6 h-4 w-28" />
        <Skeleton className="mt-3 h-4 w-32" />
      </div>
      <div className="flex-1" />
    </div>
  );
}
