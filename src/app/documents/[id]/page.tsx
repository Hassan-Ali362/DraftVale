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
      <div className="flex h-14 items-center gap-3 border-b border-rule bg-paper px-4">
        <Skeleton className="size-8" />
        <Skeleton className="h-5 w-48" />
      </div>
      <div className="stock mx-auto mt-24 max-w-[50rem] space-y-4 px-6 py-16 sm:rounded-[var(--radius-stock)] sm:px-16">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-4/5" />
      </div>
    </div>
  );
}
