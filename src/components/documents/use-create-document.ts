"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api } from "@/lib/api/client";
import type { TiptapDoc } from "@/lib/documents/types";

export function useCreateDocument() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);

  async function create(input: { title?: string; content?: TiptapDoc } = {}) {
    if (creating) return null;
    setCreating(true);
    try {
      const { id } = await api.createDocument(input);
      router.push(`/documents/${id}`);
      return id;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't create the document");
      setCreating(false);
      return null;
    }
  }

  return { create, creating };
}
