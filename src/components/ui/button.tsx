import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// Letterpress controls (Hallmark · Coral): the primary is ink board with its
// label pressed in; secondary actions are cotton cards lit from the left.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-[var(--radius-stock)] border border-transparent text-sm font-medium whitespace-nowrap outline-none select-none transition-[transform,box-shadow,background-color,color] duration-[var(--dur-short)] ease-[var(--ease-out)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] focus-visible:transition-none active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-board text-board-type [text-shadow:0_-0.75px_0_var(--color-ink)] shadow-[var(--cast-stock)] hover:-translate-y-px hover:shadow-[var(--cast-stock-lift)] hover:bg-ink-2",
        outline:
          "stock-flat text-print [text-shadow:0.5px_0.75px_0_var(--color-cotton)] hover:-translate-y-px hover:shadow-[var(--edge-stock),var(--cast-stock-lift)] aria-expanded:bg-paper-2",
        secondary: "bg-paper-2 text-ink hover:bg-paper-3 aria-expanded:bg-paper-3",
        ghost: "text-ink-2 hover:bg-paper-2 hover:text-ink aria-expanded:bg-paper-2 aria-expanded:text-ink",
        destructive:
          "bg-error text-cotton shadow-[var(--cast-stock)] hover:-translate-y-px hover:shadow-[var(--cast-stock-lift)] focus-visible:outline-[var(--color-error)]",
        link: "text-ink underline-offset-4 hover:underline hover:decoration-[var(--color-coral-deep)]",
      },
      size: {
        default: "h-9 gap-1.5 px-3.5 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-6 gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 px-3 text-[0.8125rem] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-2 px-4",
        icon: "size-9",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
