# PayTrail Product Visual Assets

This directory stores the official product illustrations and branding assets used across the PayTrail SaaS platform.
All assets follow a unified creator-economy visual identity with deep blacks, warm off-whites, and vibrant orange/gold accents.

All assets are converted to WebP/PNG format, optimized to stay strictly under 200 KB, and consumed via `next/image` with lazy loading and proper descriptive alt tags.

---

## Brand Identity & Logomarks

### 1. `logo.webp` / `logo.png` (Full Brand Logo)
- **File size**: ~37 KB (WebP) / ~238 KB (PNG)
- **Primary Usage**: Auth pages, marketing materials, email templates, invoice headers.
- **Description**: Official PayTrail logotype featuring the bold stylized black "P" with dynamic curved orange trail, accompanied by the bold wordmark ("Pay" in black, "trail" in brand orange #FF5A1F).
- **Alt text**: *"PayTrail official logo with stylized P monogram and orange brand trail"*

### 2. `logo-mark.webp` / `logo-mark.png` (Monogram Mark)
- **File size**: ~26 KB (WebP) / ~67 KB (PNG)
- **Primary Usage**: Application navbar, mobile header, browser tab favicon, touch icons (`app/icon.png`, `app/apple-icon.png`, `app/favicon.ico`).
- **Description**: Centered, high-DPI square icon of the iconic black "P" sliced by an ascending energetic orange payment trail on solid white background (original design preserved, fitted cleanly for app icon, navbar badge, & favicon).
- **Alt text**: *"PayTrail monogram mark"*

---

## 3D Product Illustrations

### 3. `hero-creator.webp`
- **File size**: ~50 KB (WebP)
- **Primary Usage**: Marketing Landing Page Hero section (`app/page.tsx`), Onboarding welcome splash (`app/(dashboard)/onboarding/page.tsx`).
- **Description**: Young creator smiling at a desk with a laptop, ring light, coffee mug ("CREATE EARN GROW"), surrounded by glowing orbital badges displaying paid invoices and INR/USD coins.
- **Generation Prompt**:
  > *"3D editorial illustration of a modern stylish Indian creator smiling behind a laptop at their studio desk, ring light and camera beside them, glowing floating cards showing invoices marked 'Payment Received' and floating gold currency coins in an orbital swirl, black hoodie, warm studio lighting, clean background, neo-editorial fintech aesthetic."*
- **Alt text**: *"Creator at studio desk celebrating received brand deal invoices and payments"*

---

### 4. `empty-wallet.webp`
- **File size**: ~24 KB (WebP)
- **Primary Usage**: Dashboard empty state (`components/dashboard/today-action-list.tsx`), Deals list empty state when no deals have been logged yet.
- **Description**: Sleek open brown leather wallet emitting a small warm amber spark on a dark neo-brutalist grid background with subtle financial chart icons.
- **Generation Prompt**:
  > *"Minimalist 3D render of an open empty brown leather wallet sitting on a dark grid platform, emitting a subtle warm orange spark from inside, soft dark studio background with faint fintech line charts, high contrast editorial product design."*
- **Alt text**: *"Empty wallet indicating no pending deals or invoices logged yet"*

---

### 5. `invoice-paid.webp`
- **File size**: ~42 KB (WebP)
- **Primary Usage**: Deal completed/paid dialog (`components/deals/milestone-tracker.tsx`), Invoice view paid stamp celebration banner (`components/invoices/invoice-view.tsx`).
- **Description**: Crisp white A4 invoice document stacked on desk, boldly stamped with green/orange "PAID" seal, surrounded by glowing checkmarks, floating gold coins, and green confetti.
- **Generation Prompt**:
  > *"3D render of a stack of modern clean invoices on a desk, the top invoice stamped with a vibrant bold 'PAID' stamp, surrounded by floating golden coins and small celebratory confetti particles, desk plant in the background, sharp lighting, editorial fintech."*
- **Alt text**: *"Invoice stack stamped PAID with celebratory golden coins and checkmarks"*

---

### 6. `overdue-clock.webp`
- **File size**: ~49 KB (WebP)
- **Primary Usage**: Overdue reminders section (`components/dashboard/today-action-list.tsx`), Automated Reminder Engine setup modal (`components/reminders/send-reminder-dialog.tsx`).
- **Description**: Surreal Salvador Dalí-inspired melting gold clock draped over a desktop calendar marked with an overdue red circle on the 24th, glowing warning triangle beside it.
- **Generation Prompt**:
  > *"Surreal 3D illustration of a luxurious melting gold clock draped over a physical desk flip calendar, calendar page circled with '24 Overdue' in red ink, a glowing amber caution sign floating nearby, dramatic dark mood lighting, editorial financial urgency."*
- **Alt text**: *"Melting clock on a desk calendar highlighting overdue payment deadlines"*

---

### 7. `brand-score.webp`
- **File size**: ~51 KB (WebP)
- **Primary Usage**: Brand Directory header (`app/(dashboard)/brands/page.tsx`), Brand Reliability Score preview card (`app/page.tsx` & brand profile).
- **Description**: Giant brass magnifying glass hovering over a detailed miniature 3D boutique storefront, projecting a holographic HUD with "Brand Score 98", 5 stars, and high performance metrics.
- **Generation Prompt**:
  > *"3D editorial render of a miniature boutique retail store building under inspection by a large magnifying glass with a brass handle, displaying an illuminated holographic badge showing '98 Brand Score' with 5 star ratings and trend indicators, sleek dark pedestal base."*
- **Alt text**: *"Magnifying glass inspecting a brand storefront with a 98 reliability score badge"*

---

### 8. `whatsapp-reminders.webp`
- **File size**: ~51 KB (WebP)
- **Primary Usage**: Landing page Roadmap Innovations section (`components/landing/features-grid-section.tsx`).
- **Description**: 3D isometric illustration of a smartphone running WhatsApp with floating reminder notifications, alarm clocks, calendar due cards, and follow-up checklists.
- **Alt text**: *"Smartphone displaying WhatsApp payment follow-up reminders and scheduled alerts"*

---

### 9. `ai-dispute.webp`
- **File size**: ~49 KB (WebP)
- **Primary Usage**: Landing page Roadmap Innovations section (`components/landing/features-grid-section.tsx`).
- **Description**: 3D isometric render of an AI dispute negotiation workflow featuring a smartphone with 'Agreement', 'Dispute Solved', legal scales of justice, gavel, and digital handshake circuits.
- **Alt text**: *"AI agreement negotiation and dispute resolution with legal scales and contract validation"*
