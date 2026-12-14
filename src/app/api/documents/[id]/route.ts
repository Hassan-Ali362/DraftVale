import type { NextRequest } from "next/server";
import { withAuth, readJson, parseId, notFound, forbidden, HttpError } from "@/lib/api/http";
import { getDocument, getDocumentRole } from "@/lib/documents/data";
import { capabilitiesFor } from "@/lib/documents/permissions";
import { updateDocumentSchema } from "@/lib/documents/schema";

type Ctx = RouteContext<"/api/documents/[id]">;

export const GET = withAuth(async ({ supabase, user }, _req: NextRequest, ctx: Ctx) => {
  const id = parseId((await ctx.params).id);
  const document = await getDocument(supabase, user.id, id);
  if (!document) throw notFound();
  return Response.json({ document });
});

export const PATCH = withAuth(async ({ supabase, user }, request: NextRequest, ctx: Ctx) => {
  const id = parseId((await ctx.params).id);
  const input = await readJson(request, updateDocumentSchema);

  const role = await getDocumentRole(supabase, user.id, id);
  if (!role) throw notFound();
  const can = capabilitiesFor(role);
  if (input.content !== undefined && !can.canEdit) throw forbidden("You have view-only access to this document");
  if (input.title !== undefined && !can.canRename) throw forbidden("You can't rename this document");

  const patch: { title?: string; content?: unknown } = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.content !== undefined) patch.content = input.content;

  // Optimistic concurrency: only apply if nobody saved a newer version.
  const { data, error } = await supabase
    .from("documents")
    .update(patch)
    .eq("id", id)
    .eq("version", input.baseVersion)
    .select("version, updated_at, title")
    .maybeSingle();
  if (error) throw error;

  if (!data) {
    const { data: current } = await supabase
      .from("documents")
      .select("version, updated_at")
      .eq("id", id)
      .maybeSingle();
    if (!current) throw notFound();
    throw new HttpError(409, "This document was changed somewhere else. Reload to get the latest version.", {
      currentVersion: current.version,
    });
  }

  return Response.json({ version: data.version, updatedAt: data.updated_at, title: data.title });
});

export const DELETE = withAuth(async ({ supabase, user }, _req: NextRequest, ctx: Ctx) => {
  const id = parseId((await ctx.params).id);
  const role = await getDocumentRole(supabase, user.id, id);
  if (!role) throw notFound();
  if (!capabilitiesFor(role).canDelete) throw forbidden("Only the owner can delete this document");

  const { error, count } = await supabase.from("documents").delete({ count: "exact" }).eq("id", id);
  if (error) throw error;
  if (!count) throw notFound();
  return new Response(null, { status: 204 });
});
