import type { NextRequest } from "next/server";
import { withAuth, readJson, parseId, notFound, forbidden, HttpError } from "@/lib/api/http";
import { getDocumentRole, listCollaborators } from "@/lib/documents/data";
import { capabilitiesFor } from "@/lib/documents/permissions";
import { updateShareSchema } from "@/lib/documents/schema";

type Ctx = RouteContext<"/api/documents/[id]/shares/[userId]">;

async function resolve(ctx: Ctx) {
  const { id, userId } = await ctx.params;
  return { id: parseId(id), userId: parseId(userId) };
}

export const PATCH = withAuth(async ({ supabase, user }, request: NextRequest, ctx: Ctx) => {
  const { id, userId } = await resolve(ctx);
  const input = await readJson(request, updateShareSchema);
  const role = await getDocumentRole(supabase, user.id, id);
  if (!role) throw notFound();
  if (!capabilitiesFor(role).canShare) throw forbidden("Only the owner can manage sharing");

  const { data, error } = await supabase
    .from("document_shares")
    .update({ permission: input.permission })
    .eq("document_id", id)
    .eq("shared_with_user_id", userId)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new HttpError(404, "That person doesn't have access");
  return Response.json({ collaborators: await listCollaborators(supabase, id) });
});

export const DELETE = withAuth(async ({ supabase, user }, _req: NextRequest, ctx: Ctx) => {
  const { id, userId } = await resolve(ctx);
  const role = await getDocumentRole(supabase, user.id, id);
  if (!role) throw notFound();
  if (!capabilitiesFor(role).canShare) throw forbidden("Only the owner can manage sharing");

  const { error } = await supabase
    .from("document_shares")
    .delete()
    .eq("document_id", id)
    .eq("shared_with_user_id", userId);
  if (error) throw error;
  return Response.json({ collaborators: await listCollaborators(supabase, id) });
});
