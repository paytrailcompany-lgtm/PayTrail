"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react"

export interface ToastItem {
  id: string
  title?: string
  description: string
  variant?: "default" | "success" | "destructive" | "brand"
  durationMs?: number
}

interface ToastContextValue {
  toasts: ToastItem[]
  toast: (item: Omit<ToastItem, "id">) => void
  dismiss: (id: string) => void
}

const ToastContext = React.createContext<ToastContextValue | undefined>(undefined)

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([])

  const dismiss = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = React.useCallback(
    (item: Omit<ToastItem, "id">) => {
      const id = Math.random().toString(36).substring(2, 9)
      const newItem: ToastItem = { ...item, id }
      setToasts((prev) => [...prev, newItem])

      const duration = item.durationMs ?? 4000
      if (duration > 0) {
        setTimeout(() => {
          dismiss(id)
        }, duration)
      }
    },
    [dismiss]
  )

  return (
    <ToastContext.Provider value={{ toasts, toast, dismiss }}>
      {children}
      <div
        role="region"
        aria-live="polite"
        className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] md:bottom-4 right-4 left-4 md:left-auto z-50 flex flex-col gap-2.5 md:max-w-sm md:w-full pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="alert"
            className={cn(
              "pointer-events-auto flex items-start gap-3 p-4 rounded-xl border-2 border-foreground bg-card text-card-foreground shadow-hard transition-all animate-in fade-in slide-in-from-bottom-2 duration-200",
              t.variant === "brand" && "bg-brand text-brand-foreground border-foreground",
              t.variant === "destructive" && "border-destructive text-destructive bg-destructive/10",
              t.variant === "success" && "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-100"
            )}
          >
            {t.variant === "success" && (
              <CheckCircle2 className="size-5 text-emerald-600 shrink-0 mt-0.5" />
            )}
            {t.variant === "destructive" && (
              <AlertCircle className="size-5 text-destructive shrink-0 mt-0.5" />
            )}
            {(!t.variant || t.variant === "default" || t.variant === "brand") && (
              <Info className="size-5 text-foreground shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              {t.title && (
                <div className="font-display font-bold text-sm tracking-tight leading-snug">
                  {t.title}
                </div>
              )}
              <div className="text-xs leading-relaxed opacity-90">
                {t.description}
              </div>
            </div>
            <button
              onClick={() => dismiss(t.id)}
              className="text-foreground/60 hover:text-foreground rounded p-0.5 transition-colors cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = React.useContext(ToastContext)
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider")
  }
  return context
}

