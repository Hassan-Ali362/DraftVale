export type Permission = "viewer" | "editor";
export type DocumentRole = "owner" | Permission;

/** Tiptap / ProseMirror JSON node. */
export type TiptapNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
};

export type TiptapDoc = TiptapNode & { type: "doc"; content: TiptapNode[] };

export type PersonSummary = {
  id: string;
  email: string;
  displayName: string | null;
};

export type DocumentSummary = {
  id: string;
  title: string;
  updatedAt: string;
  createdAt: string;
  version: number;
  role: DocumentRole;
  owner: PersonSummary;
};

export type DocumentDetail = DocumentSummary & {
  content: TiptapDoc;
};

export type Collaborator = {
  userId: string;
  email: string;
  displayName: string | null;
  permission: Permission;
  createdAt: string;
};
