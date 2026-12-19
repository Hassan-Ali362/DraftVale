import type { NextRequest } from "next/server";
import { withAuth, readJson, parseId, notFound, forbidden, HttpError } from "@/lib/api/http";
import { getDocumentRole, listCollaborators } from "@/lib/documents/data";
import { capabilitiesFor } from "@/lib/documents/permissions";
import { shareSchema } from "@/lib/documents/schema";

type Ctx = RouteContext<"/api/documents/[id]/shares">;

async function requireOwner(...args: Parameters<typeof getDocumentRole>) {
  const role = await getDocumentRole(...args);
  if (!role) throw notFound();
  if (!capabilitiesFor(role).canShare) throw forbidden("Only the owner can manage sharing");
}

export const GET = withAuth(async ({ supabase, user }, _req: NextRequest, ctx: Ctx) => {
  const id = parseId((await ctx.params).id);
  await requireOwner(supabase, user.id, id);
  return Response.json({ collaborators: await listCollaborators(supabase, id) });
});

export const POST = withAuth(async ({ supabase, user }, request: NextRequest, ctx: Ctx) => {
  const id = parseId((await ctx.params).id);
  const input = await readJson(request, shareSchema);
  await requireOwner(supabase, user.id, id);

  const { data: matches, error: lookupError } = await supabase.rpc("find_profile_by_email", {
    lookup_email: input.email,
  });
  if (lookupError) throw lookupError;
  const target = (matches as { id: string }[] | null)?.[0];
  if (!target) {
    throw new HttpError(404, "No DraftVale account uses that email. Ask them to sign up first.");
  }
  if (target.id === user.id) throw new HttpError(400, "You already own this document");

  const { error } = await supabase
    .from("document_shares")
    .insert({ document_id: id, shared_with_user_id: target.id, permission: input.permission });

  if (error?.code === "23505") {
    // Already shared: treat as a permission change.
    const { error: updateError } = await supabase
      .from("document_shares")
      .update({ permission: input.permission })
      .eq("document_id", id)
      .eq("shared_with_user_id", target.id);
    if (updateError) throw updateError;
  } else if (error) {
    throw error;
  }

  return Response.json({ collaborators: await listCollaborators(supabase, id) }, { status: 201 });
});
