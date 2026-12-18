import type { DocumentRole } from "./types";

export type Capabilities = {
  canRead: boolean;
  canEdit: boolean;
  canRename: boolean;
  canShare: boolean;
  canDelete: boolean;
};

/**
 * UI-facing capability map. This mirrors (but never replaces) the database
 * policies in supabase/migrations — the server and RLS are the authority.
 */
export function capabilitiesFor(role: DocumentRole | null | undefined): Capabilities {
  switch (role) {
    case "owner":
      return { canRead: true, canEdit: true, canRename: true, canShare: true, canDelete: true };
    case "editor":
      return { canRead: true, canEdit: true, canRename: true, canShare: false, canDelete: false };
    case "viewer":
      return { canRead: true, canEdit: false, canRename: false, canShare: false, canDelete: false };
    default:
      return { canRead: false, canEdit: false, canRename: false, canShare: false, canDelete: false };
  }
}

const ROLE_LABELS: Record<DocumentRole, string> = {
  owner: "Owner",
  editor: "Can edit",
  viewer: "Can view",
};

export function roleLabel(role: DocumentRole): string {
  return ROLE_LABELS[role];
}
