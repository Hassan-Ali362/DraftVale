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
    <div className="mx-auto w-full max-w-5xl px-4 pt-6 sm:px-8 lg:pt-10" aria-busy="true" aria-label="Loading documents">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="mt-2 h-4 w-24" />
      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-lg" />
        ))}
      </div>
      <Skeleton className="mt-8 h-64 rounded-lg" />
    </div>
  );
}
