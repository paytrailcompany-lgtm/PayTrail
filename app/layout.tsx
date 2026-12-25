import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { Space_Grotesk, Geist, Geist_Mono } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { LocaleProvider } from "@/components/providers/locale-provider";
import { PwaRegister } from "@/components/providers/pwa-register";
import { PwaInstallProvider } from "@/components/providers/pwa-install-provider";
import { AnalyticsProvider } from "@/components/providers/analytics-provider";
import { NetworkStatusBanner } from "@/components/errors/network-status-banner";
import { isValidLocale, DEFAULT_LOCALE, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/site-config";
import { serializeJsonLd } from "@/lib/security/sanitize";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://www.paytrail.online"),
  title: "PayTrail - Get Paid on Time for Every Brand Deal",
  description:
    "GST-ready invoicing, milestone payment tracking, and automated brand follow-ups for Indian creators. Never chase a brand for money again.",
  openGraph: {
    title: "PayTrail - Get Paid on Time for Every Brand Deal",
    description:
      "GST-ready invoicing, milestone payment tracking, and automated brand follow-ups for Indian creators. Never chase a brand for money again.",
    url: "/",
    siteName: "PayTrail",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "PayTrail - Get Paid on Time for Every Brand Deal",
    description:
      "GST-ready invoicing, milestone payment tracking, and automated brand follow-ups for Indian creators.",
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "PayTrail",
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF7F2" },
    { media: "(prefers-color-scheme: dark)", color: "#0A0A0A" },
  ],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const nonce = headerStore.get("x-nonce") || undefined;
  const rawLocale = cookieStore.get("paytrail_locale")?.value;
  const initialLocale: Locale = isValidLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;

  const appBaseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.paytrail.online";
  const sameAsProfiles = [
    siteConfig.instagramUrl,
    siteConfig.youtubeUrl,
    siteConfig.xUrl,
    siteConfig.linkedinUrl,
    siteConfig.facebookUrl,
    siteConfig.redditUrl,
  ].filter(Boolean);

  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteConfig.businessName,
    alternateName: siteConfig.productName,
    url: appBaseUrl,
    logo: `${appBaseUrl}/images/logo-mark.webp`,
    contactPoint: [
      {
        "@type": "ContactPoint",
        email: siteConfig.supportEmail || undefined,
        telephone: siteConfig.supportPhoneE164 || siteConfig.whatsappNumber || undefined,
        contactType: "customer support",
        areaServed: "IN",
        availableLanguage: ["en", "hi"],
      },
    ],
    ...(siteConfig.hasAddress
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: siteConfig.businessAddress,
            addressCountry: "IN",
          },
        }
      : {}),
    ...(sameAsProfiles.length > 0 ? { sameAs: sameAsProfiles } : {}),
  };

  return (
    <html
      lang={initialLocale === "hi-en" ? "en" : initialLocale}
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationJsonLd) }}
        />
      </head>
      <body className="min-h-full w-full max-w-full overflow-x-hidden flex flex-col font-sans bg-background text-foreground selection:bg-brand selection:text-brand-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange={false}
          nonce={nonce}
        >
          <LocaleProvider initialLocale={initialLocale}>
            <ToastProvider>
              <PwaInstallProvider>
                {children}
                <NetworkStatusBanner />
                <PwaRegister />
                <AnalyticsProvider />
              </PwaInstallProvider>
            </ToastProvider>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
