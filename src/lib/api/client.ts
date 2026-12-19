"use client";

import type { Collaborator, DocumentSummary, Permission, TiptapDoc } from "@/lib/documents/types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const seg = encodeURIComponent;

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...init.headers },
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "You appear to be offline. We'll keep trying.");
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  // A proxy can answer with a non-object (or a literal `null`) body, and only a
  // string is safe to show the user as a message.
  if (!res.ok) {
    const message = typeof body?.error === "string" ? body.error : "Something went wrong";
    throw new ApiError(res.status, message);
  }
  return body as T;
}

export const api = {
  listDocuments: () => request<{ documents: DocumentSummary[] }>("/api/documents"),
  createDocument: (input: { title?: string; content?: TiptapDoc } = {}) =>
    request<{ id: string }>("/api/documents", { method: "POST", body: JSON.stringify(input) }),
  updateDocument: (id: string, input: { title?: string; content?: unknown; baseVersion: number }) =>
    request<{ version: number; updatedAt: string; title: string }>(`/api/documents/${seg(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  deleteDocument: (id: string) => request<void>(`/api/documents/${seg(id)}`, { method: "DELETE" }),
  listCollaborators: (id: string) => request<{ collaborators: Collaborator[] }>(`/api/documents/${seg(id)}/shares`),
  share: (id: string, email: string, permission: Permission) =>
    request<{ collaborators: Collaborator[] }>(`/api/documents/${seg(id)}/shares`, {
      method: "POST",
      body: JSON.stringify({ email, permission }),
    }),
  updateShare: (id: string, userId: string, permission: Permission) =>
    request<{ collaborators: Collaborator[] }>(`/api/documents/${seg(id)}/shares/${seg(userId)}`, {
      method: "PATCH",
      body: JSON.stringify({ permission }),
    }),
  revokeShare: (id: string, userId: string) =>
    request<{ collaborators: Collaborator[] }>(`/api/documents/${seg(id)}/shares/${seg(userId)}`, { method: "DELETE" }),
};
