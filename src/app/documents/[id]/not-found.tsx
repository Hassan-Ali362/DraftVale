import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function DocumentNotFound() {
  return (
    <main className="flex min-h-dvh bg-paper flex-col items-center justify-center px-6 text-center">
      <span className="mb-5 flex size-12 items-center justify-center rounded-full bg-blue-soft text-blue">
        <FileQuestion className="size-6" />
      </span>
      <h1 className="max-w-none text-2xl font-[640] tracking-[-0.02em] text-ink">This document isn&apos;t available</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        It may have been deleted, or the owner hasn&apos;t shared it with you (or has removed your access).
      </p>
      <Button asChild className="mt-6">
        <Link href="/documents">Back to documents</Link>
      </Button>
    </main>
  );
}
