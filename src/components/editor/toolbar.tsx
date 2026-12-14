"use client";

import { type Editor, useEditorState } from "@tiptap/react";
import {
  Bold,
  ChevronDown,
  Italic,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
const mod = isMac ? "⌘" : "Ctrl";

const BLOCKS = [
  { value: "paragraph", label: "Normal text", shortcut: `${mod}+Alt+0`, className: "text-sm" },
  { value: "h1", label: "Heading 1", shortcut: `${mod}+Alt+1`, className: "text-lg font-semibold" },
  { value: "h2", label: "Heading 2", shortcut: `${mod}+Alt+2`, className: "text-base font-semibold" },
  { value: "h3", label: "Heading 3", shortcut: `${mod}+Alt+3`, className: "text-sm font-semibold" },
] as const;

type BlockValue = (typeof BLOCKS)[number]["value"];

function ToolbarButton({
  icon: Icon,
  label,
  shortcut,
  active,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-pressed={active}
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault() /* keep editor selection */}
          onClick={onClick}
          className={cn(
            "flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors",
            "hover:bg-muted hover:text-foreground focus-visible:outline-2 disabled:pointer-events-none disabled:opacity-35",
            active && "bg-accent text-accent-foreground hover:bg-accent",
          )}
        >
          <Icon className="size-4" strokeWidth={2.1} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="flex items-center gap-2">
        {label}
        {shortcut && <kbd className="font-sans text-[10px] opacity-70">{shortcut}</kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

const Divider = () => <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden="true" />;

export function EditorToolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      bulletList: e.isActive("bulletList"),
      orderedList: e.isActive("orderedList"),
      blockquote: e.isActive("blockquote"),
      block: (e.isActive("heading", { level: 1 })
        ? "h1"
        : e.isActive("heading", { level: 2 })
          ? "h2"
          : e.isActive("heading", { level: 3 })
            ? "h3"
            : "paragraph") as BlockValue,
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();
  const setBlock = (value: string) => {
    if (value === "paragraph") chain().setParagraph().run();
    else chain().setHeading({ level: Number(value.slice(1)) as 1 | 2 | 3 }).run();
  };
  const current = BLOCKS.find((b) => b.value === state.block) ?? BLOCKS[0];

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex items-center gap-0.5 overflow-x-auto rounded-lg border bg-card px-1.5 py-1 shadow-[var(--shadow-soft)] [scrollbar-width:none]"
    >
      <ToolbarButton icon={Undo2} label="Undo" shortcut={`${mod}+Z`} disabled={!state.canUndo} onClick={() => chain().undo().run()} />
      <ToolbarButton icon={Redo2} label="Redo" shortcut={`${mod}+Shift+Z`} disabled={!state.canRedo} onClick={() => chain().redo().run()} />
      <Divider />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Text style: ${current.label}`}
            className="flex h-8 w-[8.5rem] shrink-0 items-center justify-between gap-1 rounded-md px-2.5 text-sm text-foreground hover:bg-muted data-[state=open]:bg-muted"
          >
            {current.label}
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-52" onCloseAutoFocus={(e) => e.preventDefault()}>
          <DropdownMenuRadioGroup value={state.block} onValueChange={setBlock}>
            {BLOCKS.map((b) => (
              <DropdownMenuRadioItem key={b.value} value={b.value} className="justify-between">
                <span className={b.className}>{b.label}</span>
                <span className="ml-auto pl-4 text-[10px] text-muted-foreground">{b.shortcut}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Divider />
      <ToolbarButton icon={Bold} label="Bold" shortcut={`${mod}+B`} active={state.bold} onClick={() => chain().toggleBold().run()} />
      <ToolbarButton icon={Italic} label="Italic" shortcut={`${mod}+I`} active={state.italic} onClick={() => chain().toggleItalic().run()} />
      <ToolbarButton icon={Underline} label="Underline" shortcut={`${mod}+U`} active={state.underline} onClick={() => chain().toggleUnderline().run()} />
      <ToolbarButton icon={Strikethrough} label="Strikethrough" shortcut={`${mod}+Shift+S`} active={state.strike} onClick={() => chain().toggleStrike().run()} />
      <Divider />
      <ToolbarButton icon={List} label="Bulleted list" shortcut={`${mod}+Shift+8`} active={state.bulletList} onClick={() => chain().toggleBulletList().run()} />
      <ToolbarButton icon={ListOrdered} label="Numbered list" shortcut={`${mod}+Shift+7`} active={state.orderedList} onClick={() => chain().toggleOrderedList().run()} />
      <ToolbarButton icon={Quote} label="Quote" shortcut={`${mod}+Shift+B`} active={state.blockquote} onClick={() => chain().toggleBlockquote().run()} />
    </div>
  );
}
