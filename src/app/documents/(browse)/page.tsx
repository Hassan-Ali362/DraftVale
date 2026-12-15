import type { Metadata } from "next";
import { Suspense } from "react";
import { DocumentBrowser, type View } from "@/components/documents/document-browser";
import { Skeleton } from "@/components/ui/skeleton";
import { listDocuments } from "@/lib/documents/data";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Documents" };

export default function DocumentsPage({ searchParams }: PageProps<"/documents">) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Documents searchParams={searchParams} />
    </Suspense>
  );
}

async function Documents({ searchParams }: { searchParams: PageProps<"/documents">["searchParams"] }) {
  const { view: raw } = await searchParams;
  const view: View = raw === "mine" || raw === "shared" ? raw : "all";
  const { supabase, user } = await requireUser();
  const documents = await listDocuments(supabase, user.id);
  return <DocumentBrowser documents={documents} view={view} userId={user.id} />;
}

function ListSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[72rem] px-4 pt-7 sm:px-6 sm:pt-10 lg:px-8 lg:pt-14" aria-busy="true" aria-label="Loading documents">
      <Skeleton className="h-10 w-52" />
      <Skeleton className="mt-10 h-5 w-36" />
      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-[var(--radius-panel)]" />
        ))}
      </div>
      <Skeleton className="mt-11 h-10 w-80" />
      <Skeleton className="mt-4 h-72 rounded-[var(--radius-panel)]" />
    </div>
  );
}
