import * as React from "react"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-[var(--radius-input)] border border-input bg-cotton px-3.5 py-1 text-base text-ink transition-[border-color,box-shadow] duration-[var(--dur-micro)] outline-none hover:border-[#b9c2d0] file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-[#8a94a6] focus-visible:border-blue focus-visible:shadow-[0_0_0_3px_rgb(49_87_223/0.15)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-paper-2 disabled:opacity-60 aria-invalid:border-error aria-invalid:shadow-[0_0_0_3px_rgb(196_54_43/0.12)] md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
