import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { DocumentEditor } from "@/components/editor/document-editor";
import { Skeleton } from "@/components/ui/skeleton";
import { getDocument } from "@/lib/documents/data";
import { uuidSchema } from "@/lib/documents/schema";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Document" };

export default function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <LoadedDocument params={params} />
    </Suspense>
  );
}

async function LoadedDocument({ params }: { params: PageProps<"/documents/[id]">["params"] }) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const { supabase, user } = await requireUser();
  // RLS returns nothing for documents the user can't access, so "missing" and
  // "forbidden" look identical — no information leaks about other users' docs.
  const doc = await getDocument(supabase, user.id, id);
  if (!doc) notFound();
  return <DocumentEditor key={`${doc.id}:${doc.version}`} doc={doc} />;
}

function EditorSkeleton() {
  return (
    <div className="desk min-h-dvh" aria-busy="true" aria-label="Loading document">
      <div className="flex h-[3.75rem] items-center gap-3 border-b border-rule bg-cotton px-4 sm:h-[4.5rem] sm:px-6">
        <Skeleton className="size-9" />
        <Skeleton className="h-5 w-48" />
      </div>
      <div className="mx-auto mt-6 hidden h-[3.25rem] max-w-[36rem] rounded-[var(--radius-panel)] border border-rule bg-cotton sm:block" />
      <div className="mx-auto mt-4 max-w-[816px] space-y-4 border-rule bg-cotton px-5 py-10 sm:rounded-[var(--radius-panel)] sm:border sm:px-12 sm:py-16 lg:px-[68px]">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-4 w-48" />
        <Skeleton className="mt-8 h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-4/5" />
      </div>
    </div>
  );
}
