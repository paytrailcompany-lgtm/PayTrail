"use client"

import * as React from "react"
import Link from "next/image"
import Image from "next/image"
import NextLink from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import { StatusBadge } from "@/components/shared/status-badge"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { ErrorStateView, type ErrorType } from "@/components/errors/error-state-view"
import { FullScreenLoader } from "@/components/ui/full-screen-loader"
import { useToast } from "@/components/ui/toast"
import {
  Sparkles,
  ArrowRight,
  Receipt,
  Type,
  Sun,
  Moon,
  ArrowLeft,
} from "lucide-react"

export default function DesignSystemPage() {
  const { toast } = useToast()
  const [copiedHex, setCopiedHex] = React.useState<string | null>(null)
  const [errorTypePreview, setErrorTypePreview] = React.useState<ErrorType>('404')
  const [showLoaderPreview, setShowLoaderPreview] = React.useState<boolean>(false)

  const copyToClipboard = (hex: string) => {
    navigator.clipboard.writeText(hex)
    setCopiedHex(hex)
    toast({
      title: "Copied to clipboard",
      description: `Color code ${hex} copied`,
      variant: "brand",
    })
    setTimeout(() => setCopiedHex(null), 2000)
  }

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-brand selection:text-brand-foreground flex flex-col">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-40 w-full border-b-2 border-foreground/15 bg-card/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <NextLink href="/" className="flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="size-4" />
              <span>Back to Home</span>
            </NextLink>
            <div className="h-4 w-px bg-border hidden sm:block" />
            <div className="hidden sm:flex items-center gap-2.5">
              <div className="size-8 rounded-xl bg-card border-2 border-foreground shadow-xs p-1 overflow-hidden flex items-center justify-center">
                <Image
                  src="/images/logo-mark.webp"
                  alt="PayTrail Logo"
                  width={24}
                  height={24}
                  priority
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="font-display font-bold text-sm tracking-tight text-foreground">
                PayTrail
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle variant="segmented" />
            <NextLink href="/dashboard">
              <Button variant="brand" size="sm" className="font-semibold">
                Open App
              </Button>
            </NextLink>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 space-y-16 pb-20">
        {/* Editorial Header */}
        <div className="relative border-b-2 border-foreground/15 pb-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-semibold uppercase tracking-wider mb-3">
                <Sparkles className="size-3.5" />
                PayTrail Design System v2.0
              </div>
              <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight text-foreground">
                Editorial <span className="editorial-highlight">Fintech</span> Identity
              </h1>
              <p className="mt-2 text-base text-muted-foreground max-w-2xl leading-relaxed">
                Tailored for Indian creators doing 3 to 20 deals a month. Built on a strict 60-30-10 palette, neo-brutalist hard shadows, and WCAG AA contrast.
              </p>
            </div>
          </div>
        </div>

        {/* 1. 60-30-10 Color Foundation */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-3">
              <div className="size-7 rounded-lg bg-foreground text-background flex items-center justify-center font-display font-bold text-xs shadow-hard">
                01
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  The 60-30-10 Color Foundation
                </h2>
                <p className="text-xs text-muted-foreground">
                  60% Warm Off-White backgrounds, 30% Deep Black typography & structure, 10% Vibrant Orange accents.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* 60% Warm Backgrounds */}
            <Card variant="neo" className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="font-display font-bold text-lg">60% Warm Canvas</span>
                  <Badge variant="outline">Background</Badge>
                </div>
                <p className="text-xs text-muted-foreground mb-4">
                  Warm off-white for page backgrounds prevents clinical glare and creates editorial warmth.
                </p>
                <div className="space-y-2">
                  <div
                    onClick={() => copyToClipboard("#FAF7F2")}
                    className="group flex items-center justify-between p-3 rounded-xl border border-border bg-[#FAF7F2] text-[#0A0A0A] cursor-pointer hover:border-foreground transition-all"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="size-6 rounded-md border border-black/10 bg-[#FAF7F2]" />
                      <span className="text-xs font-mono font-semibold">#FAF7F2</span>
                    </div>
                    <span className="text-[11px] font-mono text-muted-foreground group-hover:text-foreground">
                      Warm Off-White
                    </span>
                  </div>
                  <div
                    onClick={() => copyToClipboard("#FFFFFF")}
                    className="group flex items-center justify-between p-3 rounded-xl border border-border bg-[#FFFFFF] text-[#0A0A0A] cursor-pointer hover:border-foreground transition-all"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="size-6 rounded-md border border-black/10 bg-[#FFFFFF]" />
                      <span className="text-xs font-mono font-semibold">#FFFFFF</span>
                    </div>
                    <span className="text-[11px] font-mono text-muted-foreground group-hover:text-foreground">
                      Card Surface
                    </span>
                  </div>
                </div>
              </div>
            </Card>

            {/* 30% Deep Black */}
            <Card variant="neo" className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="font-display font-bold text-lg">30% High-Contrast Black</span>
                  <Badge variant="default">Primary</Badge>
                </div>
                <p className="text-xs text-muted-foreground mb-4">
                  Grounds the layout with editorial weight. Used for text, dark buttons, and 2px borders.
                </p>
                <div className="space-y-2">
                  <div
                    onClick={() => copyToClipboard("#0A0A0A")}
                    className="group flex items-center justify-between p-3 rounded-xl border border-border bg-[#0A0A0A] text-[#FAF7F2] cursor-pointer hover:border-brand transition-all"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="size-6 rounded-md border border-white/20 bg-[#0A0A0A]" />
                      <span className="text-xs font-mono font-semibold">#0A0A0A</span>
                    </div>
                    <span className="text-[11px] font-mono text-zinc-400 group-hover:text-white">
                      Obsidian Black
                    </span>
                  </div>
                  <div
                    onClick={() => copyToClipboard("#1F1D1A")}
                    className="group flex items-center justify-between p-3 rounded-xl border border-border bg-[#1F1D1A] text-[#FAF7F2] cursor-pointer hover:border-brand transition-all"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="size-6 rounded-md border border-white/20 bg-[#1F1D1A]" />
                      <span className="text-xs font-mono font-semibold">#1F1D1A</span>
                    </div>
                    <span className="text-[11px] font-mono text-zinc-400 group-hover:text-white">
                      Dark Surface
                    </span>
                  </div>
                </div>
              </div>
            </Card>

            {/* 10% Vibrant Orange Accent */}
            <Card variant="neo" className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="font-display font-bold text-lg">10% Brand Accent</span>
                  <Badge variant="brand">Accent</Badge>
                </div>
                <p className="text-xs text-muted-foreground mb-4">
                  Reserved for key CTA buttons, active highlights, and important monetary numbers.
                </p>
                <div className="space-y-2">
                  <div
                    onClick={() => copyToClipboard("#FF5A1F")}
                    className="group flex items-center justify-between p-3 rounded-xl border-2 border-foreground bg-[#FF5A1F] text-[#0A0A0A] cursor-pointer shadow-hard hover:-translate-y-0.5 transition-transform"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="size-6 rounded-md border border-black/30 bg-[#FF5A1F]" />
                      <span className="text-xs font-mono font-bold">#FF5A1F</span>
                    </div>
                    <span className="text-[11px] font-mono font-bold">
                      Primary Accent
                    </span>
                  </div>
                  <div
                    onClick={() => copyToClipboard("#FFE9DD")}
                    className="group flex items-center justify-between p-3 rounded-xl border border-brand/30 bg-[#FFE9DD] text-[#0A0A0A] cursor-pointer hover:border-brand transition-all"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="size-6 rounded-md border border-black/10 bg-[#FFE9DD]" />
                      <span className="text-xs font-mono font-semibold">#FFE9DD</span>
                    </div>
                    <span className="text-[11px] font-mono text-brand-dark">
                      Soft Tint
                    </span>
                  </div>
                  <div
                    onClick={() => copyToClipboard("#C2410C")}
                    className="group flex items-center justify-between p-3 rounded-xl border border-border bg-white text-[#C2410C] cursor-pointer hover:border-brand transition-all"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="size-6 rounded-md border border-black/10 bg-[#C2410C]" />
                      <span className="text-xs font-mono font-bold">#C2410C</span>
                    </div>
                    <span className="text-[11px] font-mono font-medium">
                      WCAG AA Text
                    </span>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* 2. Semantic Status Colors */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-3">
              <div className="size-7 rounded-lg bg-foreground text-background flex items-center justify-center font-display font-bold text-xs shadow-hard">
                02
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Semantic Status System
                </h2>
                <p className="text-xs text-muted-foreground">
                  Small status badges only — never used as background floods.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              { status: "draft", label: "Draft", desc: "Unsent deal" },
              { status: "sent", label: "Sent", desc: "Dispatched" },
              { status: "pending", label: "Pending", desc: "Awaiting due date" },
              { status: "partially_paid", label: "Partially Paid", desc: "Advance cleared" },
              { status: "overdue", label: "Overdue", desc: "Past grace period" },
              { status: "paid", label: "Paid", desc: "Settled in full" },
              { status: "disputed", label: "Disputed", desc: "Paused follow-ups" },
            ].map((item) => (
              <Card key={item.status} className="p-3 text-center flex flex-col items-center justify-between gap-3">
                <span className="text-[11px] font-mono text-muted-foreground">{item.desc}</span>
                <StatusBadge status={item.status} />
              </Card>
            ))}
          </div>
        </section>

        {/* 3. Typography & Indian Financial Formatting */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-3">
              <div className="size-7 rounded-lg bg-foreground text-background flex items-center justify-center font-display font-bold text-xs shadow-hard">
                03
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Typography & Indian Money Formats
                </h2>
                <p className="text-xs text-muted-foreground">
                  Display font Space Grotesk for confident headlines + clean Geist for financial figures.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card variant="neo" className="p-6 space-y-4">
              <div className="text-xs font-mono uppercase text-muted-foreground flex items-center gap-2">
                <Type className="size-3.5" />
                Display Heading Scale (Space Grotesk)
              </div>
              <div className="space-y-3">
                <div>
                  <span className="text-[10px] font-mono text-muted-foreground">H1 · 36px Black</span>
                  <p className="font-display text-4xl font-black tracking-tight leading-none text-foreground">
                    Get Paid on Time.
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-muted-foreground">H2 · 28px Bold</span>
                  <p className="font-display text-2xl font-bold tracking-tight text-foreground">
                    ₹4,50,000 Total Deal Pipeline
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-muted-foreground">H3 · 20px Medium</span>
                  <p className="font-display text-xl font-semibold tracking-tight text-foreground">
                    Automated Brand Follow-ups
                  </p>
                </div>
              </div>
            </Card>

            <Card variant="neo" className="p-6 space-y-4">
              <div className="text-xs font-mono uppercase text-muted-foreground flex items-center gap-2">
                <Receipt className="size-3.5" />
                Indian Financial Formatting Rules
              </div>
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-muted/60 border border-border">
                  <div className="text-xs text-muted-foreground mb-1">Paise Integer to Formatted Rupee</div>
                  <div className="font-mono text-2xl font-bold text-foreground">
                    ₹1,25,000 <span className="text-xs text-emerald-600 font-sans font-semibold">Paid</span>
                  </div>
                  <div className="text-[11px] font-mono text-muted-foreground mt-1">
                    12500000 paise stored in Postgres — 2 decimal places suppressed for whole figures.
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-muted/60 border border-border">
                  <div className="text-xs text-muted-foreground mb-1">Date Representation</div>
                  <div className="font-mono text-lg font-bold text-foreground">
                    24 Nov 2026
                  </div>
                  <div className="text-[11px] font-mono text-muted-foreground mt-1">
                    Consistent DD MMM YYYY format across tables, invoices, and reminders.
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* 4. Neo-Brutalist Motifs & Badges */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-3">
              <div className="size-7 rounded-lg bg-foreground text-background flex items-center justify-center font-display font-bold text-xs shadow-hard">
                04
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Motifs: Stamps, Tickets, & Hard Shadows
                </h2>
                <p className="text-xs text-muted-foreground">
                  Tactile details that give PayTrail an unmistakable editorial character.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Stamp Badges */}
            <Card variant="neo" className="p-6 flex flex-col items-center justify-center text-center gap-4">
              <div className="text-xs font-mono uppercase text-muted-foreground">Stamp Badges</div>
              <div className="flex flex-wrap items-center justify-center gap-4 py-2">
                <div className="stamp-badge stamp-paid">
                  PAID IN FULL
                </div>
                <div className="stamp-badge stamp-overdue">
                  OVERDUE
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Applied on settled invoices and past-due alerts with subtle rotation.
              </p>
            </Card>

            {/* Receipt Ticket Cutout */}
            <div className="receipt-ticket p-6 flex flex-col justify-between rounded-2xl shadow-hard">
              <div className="flex items-center justify-between border-b-2 border-dashed border-foreground/20 pb-3">
                <span className="font-display font-bold text-sm">INVOICE #PT-2026-004</span>
                <span className="text-xs font-mono font-bold text-emerald-700">₹75,000</span>
              </div>
              <div className="py-4 space-y-1 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Deliverable:</span>
                  <span className="font-medium text-foreground">1x YouTube Integration</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>GST (18%):</span>
                  <span className="font-medium text-foreground">₹13,500</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>TDS Deduction (10%):</span>
                  <span className="font-medium text-red-600">-₹7,500</span>
                </div>
              </div>
              <div className="border-t-2 border-dashed border-foreground/20 pt-3 flex justify-between font-bold text-sm">
                <span>Payable to Creator:</span>
                <span className="font-mono text-brand-dark">₹81,000</span>
              </div>
            </div>

            {/* Hard Offset Shadows */}
            <Card variant="neo" className="p-6 flex flex-col items-center justify-center text-center gap-4">
              <div className="text-xs font-mono uppercase text-muted-foreground">Hard Shadow Tokens</div>
              <div className="p-4 rounded-xl bg-card border-2 border-foreground shadow-hard-lg font-mono font-bold text-sm">
                3px 3px 0px #0A0A0A
              </div>
              <p className="text-xs text-muted-foreground">
                Hard 90-degree offset shadows without blur for high-confidence tactile feel.
              </p>
            </Card>
          </div>
        </section>

        {/* 5. Reusable Component Gallery */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-3">
              <div className="size-7 rounded-lg bg-foreground text-background flex items-center justify-center font-display font-bold text-xs shadow-hard">
                05
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Component Gallery & Interactive States
                </h2>
                <p className="text-xs text-muted-foreground">
                  All buttons, inputs, skeletons, and notifications with zero hardcoded inline colors.
                </p>
              </div>
            </div>
          </div>

          {/* Buttons Gallery */}
          <Card variant="neo" className="p-6 space-y-4">
            <h3 className="font-display font-bold text-base">Button Hierarchy</h3>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="brand" size="default">
                Brand Primary <ArrowRight className="size-4 ml-1" />
              </Button>
              <Button variant="neo" size="default">
                Neo Brutalist
              </Button>
              <Button variant="default" size="default">
                High-Contrast Black
              </Button>
              <Button variant="outline" size="default">
                Outline Neutral
              </Button>
              <Button variant="secondary" size="default">
                Warm Secondary
              </Button>
              <Button variant="ghost" size="default">
                Ghost Button
              </Button>
              <Button variant="destructive" size="default">
                Destructive
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t">
              <span className="text-xs font-mono text-muted-foreground mr-2">Sizes:</span>
              <Button variant="brand" size="xs">XS (24px)</Button>
              <Button variant="brand" size="sm">SM (32px)</Button>
              <Button variant="brand" size="default">Default (36px)</Button>
              <Button variant="brand" size="lg">LG Hero (44px)</Button>
            </div>
          </Card>

          {/* Form Inputs & Skeletons */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card variant="neo" className="p-6 space-y-4">
              <h3 className="font-display font-bold text-base">Form Input Controls</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1 block">
                    Campaign / Brand Deal Name
                  </label>
                  <Input placeholder="e.g. Zepto Monsoon Campaign" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1 block">
                    Total Deal Amount (INR)
                  </label>
                  <Input placeholder="₹1,50,000" />
                </div>
              </div>
            </Card>

            <Card variant="neo" className="p-6 space-y-4">
              <h3 className="font-display font-bold text-base">Loading Skeleton Placeholders</h3>
              <div className="space-y-3">
                <Skeleton className="h-6 w-3/4 rounded-lg" />
                <Skeleton className="h-4 w-full rounded-md" />
                <div className="grid grid-cols-3 gap-3 pt-2">
                  <Skeleton className="h-16 rounded-xl" />
                  <Skeleton className="h-16 rounded-xl" />
                  <Skeleton className="h-16 rounded-xl" />
                </div>
              </div>
            </Card>
          </div>

          {/* Toast Triggers */}
          <Card variant="neo" className="p-6 space-y-4">
            <h3 className="font-display font-bold text-base">Interactive Toast System</h3>
            <p className="text-xs text-muted-foreground">
              Non-blocking notifications with high contrast styling.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="brand"
                size="sm"
                onClick={() =>
                  toast({
                    title: "Milestone Marked as Paid",
                    description: "₹50,000 advance payment recorded for Cred Campaign.",
                    variant: "brand",
                  })
                }
              >
                Trigger Brand Toast
              </Button>
              <Button
                variant="neo"
                size="sm"
                onClick={() =>
                  toast({
                    title: "Invoice Sent Successfully",
                    description: "Email dispatched via Resend to finance@mamaearth.in",
                    variant: "success",
                  })
                }
              >
                Trigger Success Toast
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  toast({
                    title: "Payment Overdue Alert",
                    description: "Milestone for Boat is 7 days past due date.",
                    variant: "destructive",
                  })
                }
              >
                Trigger Destructive Toast
              </Button>
            </div>
          </Card>
        </section>

        {/* 6. Brand Logo & Favicon Identity */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-3">
              <div className="size-7 rounded-lg bg-foreground text-background flex items-center justify-center font-display font-bold text-xs shadow-hard">
                06
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Official Brand Logo & Favicon
                </h2>
                <p className="text-xs text-muted-foreground">
                  High-DPI vector-aligned monogram mark and full wordmark with transparent backgrounds.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Full Logo */}
            <Card variant="neo" className="p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-base">Full Product Logo</span>
                  <Badge variant="brand">Primary Brand</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Used in marketing hero headers, invoice headers, and welcome screens.
                </p>
              </div>

              <div className="p-6 rounded-xl border border-border bg-card flex items-center justify-center min-h-[140px]">
                <div className="relative w-48 h-20">
                  <Image
                    src="/images/logo.webp"
                    alt="PayTrail Full Logo"
                    fill
                    className="object-contain"
                  />
                </div>
              </div>

              <div className="text-[11px] font-mono text-muted-foreground flex justify-between">
                <span>/images/logo.webp</span>
                <span>~37 KB</span>
              </div>
            </Card>

            {/* Monogram Mark */}
            <Card variant="neo" className="p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-base">Monogram Mark</span>
                  <Badge variant="outline">App Icon</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Used in navbars, mobile apps, avatars, and compact buttons.
                </p>
              </div>

              <div className="p-6 rounded-xl border border-border bg-card flex items-center justify-center min-h-[140px]">
                <div className="size-20 rounded-2xl border-2 border-foreground shadow-hard bg-card p-2 flex items-center justify-center overflow-hidden">
                  <Image
                    src="/images/logo-mark.webp"
                    alt="PayTrail Mark"
                    width={64}
                    height={64}
                    className="object-contain"
                  />
                </div>
              </div>

              <div className="text-[11px] font-mono text-muted-foreground flex justify-between">
                <span>/images/logo-mark.webp</span>
                <span>~26 KB</span>
              </div>
            </Card>

            {/* Favicon & Touch Icon */}
            <Card variant="neo" className="p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-base">Browser Tab Favicon</span>
                  <Badge variant="secondary">Browser & PWA</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Multi-res ICO (16x16, 32x32) & 512x512 PNG touch icon for home screens.
                </p>
              </div>

              <div className="p-6 rounded-xl border border-border bg-card flex items-center justify-center gap-6 min-h-[140px]">
                <div className="flex flex-col items-center gap-2">
                  <div className="size-10 rounded-lg border border-border bg-secondary flex items-center justify-center p-1">
                    <Image
                      src="/images/logo-mark.webp"
                      alt="Favicon 32x32"
                      width={24}
                      height={24}
                      className="object-contain"
                    />
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground">32x32</span>
                </div>

                <div className="flex flex-col items-center gap-2">
                  <div className="size-7 rounded-md border border-border bg-secondary flex items-center justify-center p-0.5">
                    <Image
                      src="/images/logo-mark.webp"
                      alt="Favicon 16x16"
                      width={16}
                      height={16}
                      className="object-contain"
                    />
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground">16x16</span>
                </div>
              </div>

              <div className="text-[11px] font-mono text-muted-foreground flex justify-between">
                <span>app/favicon.ico</span>
                <span>Multi-res ICO</span>
              </div>
            </Card>
          </div>
        </section>

        {/* 7. AI-Generated Visual Assets */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-3">
              <div className="size-7 rounded-lg bg-foreground text-background flex items-center justify-center font-display font-bold text-xs shadow-hard">
                07
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Official 3D Product Illustrations
                </h2>
                <p className="text-xs text-muted-foreground">
                  All 5 assets converted to WebP under 55KB each, cataloged in /public/images/README.md.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* 1. Hero Creator */}
            <Card variant="neo" className="overflow-hidden p-0">
              <div className="relative aspect-[16/9] w-full bg-muted">
                <Image
                  src="/images/hero-creator.webp"
                  alt="Creator at studio desk"
                  fill
                  className="object-cover"
                  loading="lazy"
                />
              </div>
              <div className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm">hero-creator.webp</span>
                  <span className="text-[11px] font-mono text-muted-foreground">50 KB</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Marketing landing hero & onboarding welcome screen.
                </p>
              </div>
            </Card>

            {/* 2. Empty Wallet */}
            <Card variant="neo" className="overflow-hidden p-0">
              <div className="relative aspect-[16/9] w-full bg-muted">
                <Image
                  src="/images/empty-wallet.webp"
                  alt="Empty glowing wallet"
                  fill
                  className="object-cover"
                  loading="lazy"
                />
              </div>
              <div className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm">empty-wallet.webp</span>
                  <span className="text-[11px] font-mono text-muted-foreground">24 KB</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Dashboard & deals empty state when no brand deals are logged yet.
                </p>
              </div>
            </Card>

            {/* 3. Invoice Paid */}
            <Card variant="neo" className="overflow-hidden p-0">
              <div className="relative aspect-[16/9] w-full bg-muted">
                <Image
                  src="/images/invoice-paid.webp"
                  alt="Invoice stack stamped PAID"
                  fill
                  className="object-cover"
                  loading="lazy"
                />
              </div>
              <div className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm">invoice-paid.webp</span>
                  <span className="text-[11px] font-mono text-muted-foreground">42 KB</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Deal settlement celebration & marked-as-paid confirmation modal.
                </p>
              </div>
            </Card>

            {/* 4. Overdue Clock */}
            <Card variant="neo" className="overflow-hidden p-0">
              <div className="relative aspect-[16/9] w-full bg-muted">
                <Image
                  src="/images/overdue-clock.webp"
                  alt="Melting clock on calendar"
                  fill
                  className="object-cover"
                  loading="lazy"
                />
              </div>
              <div className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm">overdue-clock.webp</span>
                  <span className="text-[11px] font-mono text-muted-foreground">49 KB</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Overdue follow-up queue & reminder automation setup.
                </p>
              </div>
            </Card>

            {/* 5. Brand Score */}
            <Card variant="neo" className="overflow-hidden p-0">
              <div className="relative aspect-[16/9] w-full bg-muted">
                <Image
                  src="/images/brand-score.webp"
                  alt="Magnifying glass inspecting brand store"
                  fill
                  className="object-cover"
                  loading="lazy"
                />
              </div>
              <div className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm">brand-score.webp</span>
                  <span className="text-[11px] font-mono text-muted-foreground">51 KB</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Brand Directory header & creator reliability score lookup.
                </p>
              </div>
            </Card>
          </div>
        </section>

        {/* 8. Reusable Empty State Demo */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-3">
              <div className="size-7 rounded-lg bg-foreground text-background flex items-center justify-center font-display font-bold text-xs shadow-hard">
                08
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Reusable EmptyState Component
                </h2>
                <p className="text-xs text-muted-foreground">
                  Standardized illustration container with custom title, copy, and action button.
                </p>
              </div>
            </div>
          </div>

          <EmptyState
            card
            preset="wallet"
            title="No brand deals logged yet"
            description="Log your first brand deal to generate GST-ready invoices, schedule milestone payouts, and automate follow-ups to finance contacts."
            action={
              <Button variant="brand" size="default">
                Log Your First Deal <ArrowRight className="size-4 ml-1" />
              </Button>
            }
            secondaryAction={
              <Button variant="outline" size="default">
                Browse Brand Directory
              </Button>
            }
          />
        </section>

        {/* 09. Error States & Branded Loading System */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b pb-3 gap-3">
            <div className="flex items-center gap-3">
              <div className="size-7 rounded-lg bg-foreground text-background flex items-center justify-center font-display font-bold text-xs shadow-hard">
                09
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Error Experiences & Branded Loader
                </h2>
                <p className="text-xs text-muted-foreground">
                  Fintech-grade 404, offline network recovery, 500 server crash, 503 maintenance, and viewport-centered loader.
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="brand"
              size="sm"
              onClick={() => {
                setShowLoaderPreview(true);
                setTimeout(() => setShowLoaderPreview(false), 5000);
              }}
              className="font-semibold shadow-hard"
            >
              <Sparkles className="size-3.5 mr-1" />
              Preview Full-Screen Loader (5s)
            </Button>
          </div>

          {/* Interactive State Tabs */}
          <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-xl bg-secondary/50 border border-border">
            {(
              [
                { id: '404', label: '404 Lost Trail' },
                { id: 'network', label: 'Network Offline' },
                { id: '500', label: '500 Server Crash' },
                { id: '503', label: '503 Unavailable' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setErrorTypePreview(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  errorTypePreview === tab.id
                    ? 'bg-card text-foreground shadow-xs border border-border'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Live Component Container */}
          <div className="rounded-2xl border-2 border-foreground/15 bg-card overflow-hidden shadow-hard">
            <ErrorStateView
              type={errorTypePreview}
              showBack={false}
              showDashboard={true}
              onRetry={() => {
                toast({
                  title: 'Retry Triggered',
                  description: `Simulated recovery attempt for state: ${errorTypePreview.toUpperCase()}`,
                  variant: 'brand',
                });
              }}
            />
          </div>
        </section>
      </main>

      {/* Interactive Full-Screen Loader Preview */}
      {showLoaderPreview && (
        <div className="fixed inset-0 z-50">
          <FullScreenLoader
            message="Previewing PayTrail Branded Loader..."
            subMessage="Click 'Exit Preview' or wait 5s to return"
          />
          <button
            type="button"
            onClick={() => setShowLoaderPreview(false)}
            className="fixed top-5 right-5 z-[60] px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-mono font-bold border border-white/20 backdrop-blur-md transition-colors"
          >
            ✕ Exit Preview
          </button>
        </div>
      )}
    </div>
  )
}

