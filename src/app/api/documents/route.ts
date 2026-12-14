import { withAuth, readJson } from "@/lib/api/http";
import { listDocuments } from "@/lib/documents/data";
import { createDocumentSchema } from "@/lib/documents/schema";

export const GET = withAuth(async ({ supabase, user }) => {
  const documents = await listDocuments(supabase, user.id);
  return Response.json({ documents });
});

export const POST = withAuth(async ({ supabase, user }, request: Request) => {
  const input = await readJson(request, createDocumentSchema);
  const { data, error } = await supabase
    .from("documents")
    .insert({
      title: input.title ?? "Untitled",
      ...(input.content ? { content: input.content } : {}),
      owner_id: user.id,
    })
    .select("id")
    .single();
  if (error) throw error;
  return Response.json({ id: data.id }, { status: 201 });
});
