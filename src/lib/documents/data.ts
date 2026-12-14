import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import type {
  Collaborator,
  DocumentDetail,
  DocumentRole,
  DocumentSummary,
  Permission,
  PersonSummary,
  TiptapDoc,
} from "./types";

/**
 * Data access layer. Every function takes a request-scoped Supabase client,
 * so all reads/writes run as the signed-in user under Row Level Security.
 * The explicit role checks here exist to return precise errors (403 vs 404);
 * they are not the security boundary — the database policies are.
 */

type ProfileRow = { id: string; email: string; display_name: string | null };

const toPerson = (p: ProfileRow | null | undefined, fallbackId: string): PersonSummary => ({
  id: p?.id ?? fallbackId,
  email: p?.email ?? "",
  displayName: p?.display_name ?? null,
});

export async function getUser(supabase: SupabaseClient): Promise<User | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

const SUMMARY_COLUMNS =
  "id, title, created_at, updated_at, owner_id, version, owner:profiles!documents_owner_id_fkey(id, email, display_name)";

type SummaryRow = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  owner_id: string;
  version: number;
  owner: ProfileRow | null;
};

async function sharedPermissions(supabase: SupabaseClient, userId: string, docIds?: string[]) {
  let query = supabase
    .from("document_shares")
    .select("document_id, permission")
    .eq("shared_with_user_id", userId);
  if (docIds) query = query.in("document_id", docIds);
  const { data, error } = await query;
  if (error) throw error;
  return new Map((data ?? []).map((r) => [r.document_id as string, r.permission as Permission]));
}

function toSummary(row: SummaryRow, userId: string, perms: Map<string, Permission>): DocumentSummary | null {
  const role: DocumentRole | undefined = row.owner_id === userId ? "owner" : perms.get(row.id);
  if (!role) return null;
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    version: row.version,
    role,
    owner: toPerson(row.owner, row.owner_id),
  };
}

export async function listDocuments(supabase: SupabaseClient, userId: string): Promise<DocumentSummary[]> {
  const [{ data, error }, perms] = await Promise.all([
    supabase.from("documents").select(SUMMARY_COLUMNS).order("updated_at", { ascending: false }).limit(500),
    sharedPermissions(supabase, userId),
  ]);
  if (error) throw error;
  return ((data ?? []) as unknown as SummaryRow[])
    .map((row) => toSummary(row, userId, perms))
    .filter((d): d is DocumentSummary => d !== null);
}

export async function getDocumentRole(
  supabase: SupabaseClient,
  userId: string,
  documentId: string,
): Promise<DocumentRole | null> {
  const { data, error } = await supabase
    .from("documents")
    .select("owner_id")
    .eq("id", documentId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null; // Not found *or* not visible: indistinguishable on purpose.
  if (data.owner_id === userId) return "owner";
  const perms = await sharedPermissions(supabase, userId, [documentId]);
  return perms.get(documentId) ?? null;
}

export async function getDocument(
  supabase: SupabaseClient,
  userId: string,
  documentId: string,
): Promise<DocumentDetail | null> {
  const [{ data, error }, perms] = await Promise.all([
    supabase
      .from("documents")
      .select(`${SUMMARY_COLUMNS}, content`)
      .eq("id", documentId)
      .maybeSingle(),
    sharedPermissions(supabase, userId, [documentId]),
  ]);
  if (error) throw error;
  if (!data) return null;
  const row = data as unknown as SummaryRow & { content: TiptapDoc };
  const summary = toSummary(row, userId, perms);
  if (!summary) return null;
  return { ...summary, content: row.content };
}

export async function listCollaborators(supabase: SupabaseClient, documentId: string): Promise<Collaborator[]> {
  const { data, error } = await supabase
    .from("document_shares")
    .select(
      "shared_with_user_id, permission, created_at, profile:profiles!document_shares_shared_with_user_id_fkey(id, email, display_name)",
    )
    .eq("document_id", documentId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  type Row = {
    shared_with_user_id: string;
    permission: Permission;
    created_at: string;
    profile: ProfileRow | null;
  };
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    userId: r.shared_with_user_id,
    email: r.profile?.email ?? "",
    displayName: r.profile?.display_name ?? null,
    permission: r.permission,
    createdAt: r.created_at,
  }));
}
