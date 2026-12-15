"use client";

import { useRef, useState } from "react";
import { FileUp, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { ACCEPT_ATTRIBUTE, readImportFile } from "@/lib/import/file";
import { useCreateDocument } from "./use-create-document";

export function ImportDropzone({ compact = false, onDone }: { compact?: boolean; onDone?: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyName, setBusyName] = useState<string | null>(null);
  const { create } = useCreateDocument();

  async function handleFile(file: File | undefined) {
    if (!file || busyName) return;
    setError(null);
    setBusyName(file.name);
    const result = await readImportFile(file);
    if (!result.ok) {
      setError(result.error);
      setBusyName(null);
      return;
    }
    const id = await create({ title: result.title, content: result.content });
    if (id) {
      toast.success(`Imported “${file.name}”`);
      onDone?.();
    } else {
      setBusyName(null);
    }
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Import a .txt or .md file. Drop a file here or press Enter to choose one."
        aria-busy={Boolean(busyName)}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length > 1) {
            setError("Drop one file at a time.");
            return;
          }
          void handleFile(e.dataTransfer.files[0]);
        }}
        className={cn(
          "group flex flex-col bg-paper items-center justify-center rounded-[var(--radius-card)] border border-dashed text-center transition-[border-color,background-color] duration-[var(--dur-short)]",
          compact ? "px-6 py-9" : "px-6 py-12",
          dragging ? "border-blue bg-blue-tint" : "border-rule-2 hover:border-blue/60 hover:bg-blue-tint",
        )}
      >
        <span className="mb-3 flex size-11 items-center justify-center rounded-full bg-blue-soft text-blue">
          {busyName ? <Loader2 className="size-5 animate-spin" /> : <FileUp className="size-5" />}
        </span>
        <p className="text-sm font-medium text-ink">
          {busyName ? `Importing ${busyName}…` : dragging ? "Drop to import" : "Drop a file here, or click to browse"}
        </p>
        <p className="mt-1 text-xs text-ink-3">Markdown (.md) or plain text (.txt), up to 1 MB</p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      <p role="alert" className="mt-2 text-xs text-error empty:mt-0">
        {error}
      </p>
    </div>
  );
}

export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Import a document</DialogTitle>
          <DialogDescription>
            Headings, lists, bold and italic from Markdown become editable formatting.
          </DialogDescription>
        </DialogHeader>
        <ImportDropzone compact onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function ImportButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" className={className} onClick={() => setOpen(true)}>
        <Upload className="size-[18px]" />
        Import
      </Button>
      <ImportDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
