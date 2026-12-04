import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-xl font-medium whitespace-nowrap transition-all outline-none select-none touch-manipulation disabled:pointer-events-none disabled:opacity-50 cursor-pointer [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs active:translate-y-px",
        brand:
          "bg-gradient-to-b from-[#FF662E] to-[#FF5A1F] text-[#0A0A0A] font-semibold shadow-sm hover:brightness-105 hover:-translate-y-px active:translate-y-0 transition-all",
        neo:
          "bg-card text-foreground font-medium border border-border/80 shadow-xs hover:bg-secondary/70 hover:border-foreground/20 active:translate-y-px transition-all",
        outline:
          "border border-border/80 hover:border-foreground/25 bg-background text-foreground hover:bg-secondary/60 active:translate-y-px",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-muted border border-border/80 active:translate-y-px",
        ghost:
          "hover:bg-muted hover:text-foreground text-foreground active:translate-y-px",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-xs active:translate-y-px",
        link: "text-brand underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-[44px] md:min-h-9 h-11 md:h-9 gap-2 px-4 text-base md:text-sm",
        xs: "h-7 md:h-6 gap-1 rounded-lg px-2.5 md:px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "min-h-[38px] md:min-h-8 h-9 md:h-8 gap-1.5 rounded-lg px-3 text-sm md:text-xs [&_svg:not([class*='size-'])]:size-3.5",
        lg: "min-h-[48px] md:min-h-11 h-12 md:h-11 gap-2.5 rounded-xl px-6 text-base font-semibold [&_svg:not([class*='size-'])]:size-5",
        icon: "size-11 md:size-9",
        "icon-sm": "size-9 md:size-8",
        "icon-lg": "size-12 md:size-11",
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
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
