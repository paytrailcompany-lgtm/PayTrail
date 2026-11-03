import * as React from "react"
import Image from "next/image"
import { cn } from "@/lib/utils"

export type EmptyStatePreset = "wallet" | "invoice" | "clock" | "brand" | "creator"

const PRESET_IMAGES: Record<
  EmptyStatePreset,
  { src: string; alt: string; width: number; height: number }
> = {
  wallet: {
    src: "/images/empty-wallet.webp",
    alt: "Empty wallet indicating no pending deals or payments logged yet",
    width: 240,
    height: 135,
  },
  invoice: {
    src: "/images/invoice-paid.webp",
    alt: "Stack of invoices marked with a green stamp",
    width: 240,
    height: 135,
  },
  clock: {
    src: "/images/overdue-clock.webp",
    alt: "Melting clock on a calendar showing overdue deadlines",
    width: 240,
    height: 135,
  },
  brand: {
    src: "/images/brand-score.webp",
    alt: "Inspection glass displaying verified brand reliability score",
    width: 240,
    height: 135,
  },
  creator: {
    src: "/images/hero-creator.webp",
    alt: "Creator seated at desk managing payments and deals",
    width: 240,
    height: 135,
  },
}

export interface EmptyStateProps {
  title: string
  description?: string
  preset?: EmptyStatePreset
  imageSrc?: string
  imageAlt?: string
  action?: React.ReactNode
  secondaryAction?: React.ReactNode
  className?: string
  card?: boolean
}

export function EmptyState({
  title,
  description,
  preset = "wallet",
  imageSrc,
  imageAlt,
  action,
  secondaryAction,
  className,
  card = false,
}: EmptyStateProps) {
  const chosen = imageSrc
    ? { src: imageSrc, alt: imageAlt || title, width: 240, height: 135 }
    : PRESET_IMAGES[preset]

  return (
    <div
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-center justify-center text-center p-8 md:p-12 transition-all",
        card && "border-2 border-border/80 bg-card rounded-2xl shadow-xs",
        className
      )}
    >
      <div className="relative mb-6 overflow-hidden rounded-xl border border-border/60 bg-muted/30 shadow-xs max-w-[260px] aspect-[16/9] flex items-center justify-center">
        <Image
          src={chosen.src}
          alt={chosen.alt}
          width={chosen.width}
          height={chosen.height}
          loading="lazy"
          className="object-cover w-full h-full"
        />
      </div>

      <h3 className="font-display text-xl font-bold tracking-tight text-foreground mb-2">
        {title}
      </h3>

      {description && (
        <p className="max-w-md text-sm text-muted-foreground leading-relaxed mb-6">
          {description}
        </p>
      )}

      {(action || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  )
}

