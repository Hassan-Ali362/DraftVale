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
    <div className="min-h-dvh">
      <div className="flex h-16 items-center justify-between border-b border-rule bg-cotton px-4 sm:px-6 md:h-[4.5rem] lg:px-12">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="hidden h-10 w-[28rem] md:block" />
        <Skeleton className="size-9 rounded-full" />
      </div>
    </div>
  );
}
