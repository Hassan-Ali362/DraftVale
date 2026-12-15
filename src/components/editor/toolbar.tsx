"use client";

import { type Editor, useEditorState } from "@tiptap/react";
import {
  Bold,
  ChevronDown,
  Italic,
  MoreHorizontal,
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
  DropdownMenuItem,
  DropdownMenuSeparator,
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
            "press flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-button)] text-ink-2 transition-[background-color,color,transform] duration-[var(--dur-micro)]",
            "hover:bg-paper-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] disabled:pointer-events-none disabled:opacity-35",
            active && "bg-blue-soft text-blue hover:bg-blue-soft hover:text-blue",
          )}
        >
          <Icon className="size-[18px]" strokeWidth={1.9} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="flex items-center gap-2">
        {label}
        {shortcut && <kbd className="fig text-[10px] opacity-70">{shortcut}</kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

const Divider = () => <span className="mx-2 h-6 w-px shrink-0 bg-rule" aria-hidden="true" />;

export function EditorToolbar({ editor, variant }: { editor: Editor; variant: "floating" | "compact" }) {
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

  const blockMenu = (compact: boolean) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Text style: ${current.label}`}
          className={cn(
            "flex h-10 shrink-0 items-center justify-between gap-1.5 rounded-[var(--radius-button)] px-3 text-[0.9375rem] text-ink transition-colors duration-[var(--dur-micro)] hover:bg-paper-2 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] data-[state=open]:bg-paper-2",
            compact ? "w-auto px-2.5" : "w-[9.5rem]",
          )}
        >
          {compact ? <span className="text-[0.9375rem] font-medium text-ink-2" aria-hidden="true">Aa</span> : current.label}
          <ChevronDown className="size-4 text-ink-3" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52" onCloseAutoFocus={(e) => e.preventDefault()}>
        <DropdownMenuRadioGroup value={state.block} onValueChange={setBlock}>
          {BLOCKS.map((b) => (
            <DropdownMenuRadioItem key={b.value} value={b.value} className="justify-between">
              <span className={b.className}>{b.label}</span>
              <span className="ml-auto pl-4 text-[10px] text-ink-3">{b.shortcut}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (variant === "floating") {
    return (
      /* Tablet and desktop: one floating bar with every control. */
      <div
        role="toolbar"
        aria-label="Formatting"
        className="flex items-center gap-1 rounded-[var(--radius-panel)] border border-rule bg-cotton px-2 py-1.5 shadow-[var(--cast-float)]"
      >
        <ToolbarButton icon={Undo2} label="Undo" shortcut={`${mod}+Z`} disabled={!state.canUndo} onClick={() => chain().undo().run()} />
        <ToolbarButton icon={Redo2} label="Redo" shortcut={`${mod}+Shift+Z`} disabled={!state.canRedo} onClick={() => chain().redo().run()} />
        <Divider />
        {blockMenu(false)}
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

  return (
    /* Phones: the most used controls, the rest in an overflow menu. */
    <div role="toolbar" aria-label="Formatting" className="flex w-full items-center justify-between gap-0.5">
        <ToolbarButton icon={Undo2} label="Undo" disabled={!state.canUndo} onClick={() => chain().undo().run()} />
        {blockMenu(true)}
        <ToolbarButton icon={Bold} label="Bold" active={state.bold} onClick={() => chain().toggleBold().run()} />
        <ToolbarButton icon={Italic} label="Italic" active={state.italic} onClick={() => chain().toggleItalic().run()} />
        <ToolbarButton icon={Underline} label="Underline" active={state.underline} onClick={() => chain().toggleUnderline().run()} />
        <ToolbarButton icon={List} label="Bulleted list" active={state.bulletList} onClick={() => chain().toggleBulletList().run()} />
        <ToolbarButton icon={ListOrdered} label="Numbered list" active={state.orderedList} onClick={() => chain().toggleOrderedList().run()} />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="More formatting"
              className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-button)] text-ink-2 hover:bg-paper-2 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] data-[state=open]:bg-paper-2"
            >
              <MoreHorizontal className="size-5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48" onCloseAutoFocus={(e) => e.preventDefault()}>
            <DropdownMenuItem disabled={!state.canRedo} onSelect={() => chain().redo().run()}>
              <Redo2 />
              Redo
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => chain().toggleStrike().run()} className={cn(state.strike && "text-blue")}>
              <Strikethrough />
              Strikethrough
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => chain().toggleBlockquote().run()} className={cn(state.blockquote && "text-blue")}>
              <Quote />
              Quote
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
    </div>
  );
}
