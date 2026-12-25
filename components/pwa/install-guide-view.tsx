'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Compass,
  Download,
  ExternalLink,
  Globe,
  HelpCircle,
  Laptop,
  Loader2,
  Monitor,
  RefreshCw,
  Share,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePwaInstall } from '@/components/providers/pwa-install-provider';
import {
  getBrowserLabel,
  getPlatformLabel,
  type PwaPlatform,
} from '@/lib/pwa/install-manager';
import { cn } from '@/lib/utils';

type GuideTab = PwaPlatform;

const PLATFORM_TABS: Array<{ id: GuideTab; label: string; icon: typeof Monitor }> = [
  { id: 'windows', label: 'Windows', icon: Monitor },
  { id: 'macos', label: 'macOS', icon: Laptop },
  { id: 'android', label: 'Android', icon: Smartphone },
  { id: 'ios', label: 'iPhone / iPad', icon: Share },
  { id: 'other', label: 'Other browsers', icon: Globe },
];

const TROUBLESHOOTING_ITEMS = [
  {
    id: 'no-button',
    question: "I don't see an automatic Install prompt or button",
    answer:
      'Not every browser exposes the automatic installation API. Firefox, Safari, and embedded in-app browsers never fire it, and Chromium browsers hide it if you recently dismissed the prompt or already installed PayTrail. Use the browser menu steps for your platform above — they install the exact same app.',
  },
  {
    id: 'already-installed',
    question: 'PayTrail is already installed — where can I find it?',
    answer:
      'On Windows, press the Windows key and type "PayTrail" (you can right-click to pin it to the Taskbar). On macOS, open Spotlight (Cmd + Space) or Launchpad and search for PayTrail. On Android and iPhone/iPad, swipe to your app drawer or Home Screen.',
  },
  {
    id: 'in-app-browser',
    question: 'I opened this link inside Instagram, WhatsApp, or LinkedIn',
    answer:
      'Embedded social app browsers block app installation. Tap the menu icon (⋮ or •••) or Share icon and choose "Open in Chrome", "Open in Edge", or "Open in Safari", then return to paytrail.online/install.',
  },
  {
    id: 'dismissed-prompt',
    question: 'I dismissed the install prompt earlier — can I install later?',
    answer:
      'Yes. You can always install PayTrail manually from your browser menu or address bar install icon without waiting for the prompt to reappear.',
  },
  {
    id: 'no-apk-msix',
    question: 'Do I need to download an APK or MSIX file on Windows or Mac?',
    answer:
      'No. The PayTrail PWA runs as a native standalone window with its own icon and automatic updates directly from your browser — zero certificate warnings and zero manual installers on desktop.',
  },
];

function StepBadge({ number }: { number: number }) {
  return (
    <span className="size-6 rounded-lg bg-brand text-brand-foreground font-mono font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
      {number}
    </span>
  );
}

function StatusReadinessPill({
  label,
  value,
  ok,
}: {
  label: string;
  value: string;
  ok: boolean | null;
}) {
  return (
    <div className="rounded-xl border border-border bg-card px-3.5 py-2.5 flex items-center justify-between gap-3">
      <span className="text-xs font-mono text-muted-foreground">{label}</span>
      <span
        className={cn(
          'inline-flex items-center gap-1.5 text-xs font-mono font-bold',
          ok === true && 'text-emerald-600 dark:text-emerald-400',
          ok === false && 'text-amber-700 dark:text-amber-400',
          ok === null && 'text-muted-foreground'
        )}
      >
        {ok === true ? (
          <CheckCircle2 className="size-3.5 shrink-0" />
        ) : ok === false ? (
          <AlertCircle className="size-3.5 shrink-0" />
        ) : null}
        <span>{value}</span>
      </span>
    </div>
  );
}

export function InstallGuideView() {
  const {
    mounted,
    isInstalled,
    canPrompt,
    isPrompting,
    status,
    lastError,
    platformInfo,
    isSecureContext,
    promptInstall,
    clearError,
  } = usePwaInstall();

  const [selectedTab, setSelectedTab] = useState<GuideTab | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>('no-button');

  const activeTab: GuideTab = selectedTab ?? (mounted ? platformInfo.platform : 'windows');
  const detectedPlatformLabel = getPlatformLabel(platformInfo.platform);
  const detectedBrowserLabel = getBrowserLabel(platformInfo.browser);

  const handleInstallClick = async () => {
    await promptInstall('install_page');
  };

  return (
    <div className="flex-1 bg-background">
      {/* Top Breadcrumb + Hero Header */}
      <section className="pt-8 pb-12 md:pt-12 md:pb-16 border-b-2 border-foreground/15 relative overflow-hidden">
        <div className="absolute top-0 right-1/4 -z-10 w-96 h-96 bg-gradient-to-br from-brand/15 to-transparent blur-3xl pointer-events-none" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-muted-foreground hover:text-brand-dark transition-colors"
            >
              <ArrowLeft className="size-3.5" />
              Back to PayTrail home
            </Link>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-[11px] font-mono font-bold uppercase tracking-wider">
              <Sparkles className="size-3" />
              Progressive Web App (PWA)
            </div>
          </div>

          <div className="max-w-3xl space-y-4">
            <h1 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground leading-[1.08]">
              Install <span className="editorial-highlight">PayTrail</span> on any device.
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              Run PayTrail in its own clean window with one-tap access from your Start Menu, Dock, or Home Screen. Same account, automatic updates, and zero unsigned desktop installers.
            </p>
          </div>

          {/* Dynamic Status Card */}
          <div className="rounded-2xl border-2 border-foreground bg-foreground text-background shadow-hard-lg p-6 sm:p-8 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
              <div className="space-y-2 max-w-2xl">
                {mounted && isInstalled ? (
                  <>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-mono font-bold uppercase tracking-wider">
                      <CheckCircle2 className="size-3.5" />
                      Already Installed
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight">
                      PayTrail is running as an installed app.
                    </h2>
                    <p className="text-xs sm:text-sm text-background/80 leading-relaxed">
                      You already have PayTrail installed in standalone mode. Open your dashboard below or pin the app icon to your taskbar, Dock, or Home Screen for faster access.
                    </p>
                  </>
                ) : mounted && status === 'accepted' ? (
                  <>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand/20 border border-brand/50 text-brand text-[11px] font-mono font-bold uppercase tracking-wider">
                      <RefreshCw className="size-3.5" />
                      Installation Accepted
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight">
                      Finishing setup in your browser…
                    </h2>
                    <p className="text-xs sm:text-sm text-background/80 leading-relaxed">
                      You accepted the installation prompt. Your browser is adding PayTrail now — once complete, launch it from your Start Menu, Dock, or Home Screen.
                    </p>
                  </>
                ) : canPrompt ? (
                  <>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-mono font-bold uppercase tracking-wider">
                      <Download className="size-3.5" />
                      Ready for One-Click Install
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight">
                      Your browser supports instant installation.
                    </h2>
                    <p className="text-xs sm:text-sm text-background/80 leading-relaxed">
                      Detected {detectedBrowserLabel} on {detectedPlatformLabel}. Click below to open the native browser installation prompt.
                    </p>
                  </>
                ) : mounted && status === 'dismissed' ? (
                  <>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-mono font-bold uppercase tracking-wider">
                      <AlertCircle className="size-3.5" />
                      Prompt Dismissed
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight">
                      No problem — install manually anytime.
                    </h2>
                    <p className="text-xs sm:text-sm text-background/80 leading-relaxed">
                      The browser only shows its automatic prompt once per visit. Follow the quick manual steps for {detectedPlatformLabel} below whenever you are ready.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand/20 border border-brand/40 text-brand text-[11px] font-mono font-bold uppercase tracking-wider">
                      <Compass className="size-3.5" />
                      {mounted && platformInfo.isInAppBrowser
                        ? 'Open in Full Browser'
                        : 'Guided Manual Setup'}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight">
                      {mounted && platformInfo.isInAppBrowser
                        ? 'Switch out of this in-app browser to install.'
                        : 'Follow the quick steps for your browser.'}
                    </h2>
                    <p className="text-xs sm:text-sm text-background/80 leading-relaxed">
                      {mounted
                        ? platformInfo.isInAppBrowser
                          ? 'In-app browsers (Instagram, WhatsApp, LinkedIn) disable app installation. Open this page in Chrome, Edge, or Safari to install PayTrail.'
                          : `Automatic install prompts aren't currently exposed by ${detectedBrowserLabel} on ${detectedPlatformLabel}. Not every browser supports the same API — use the verified steps below to install PayTrail in under 20 seconds.`
                        : 'Use the one-click install prompt when supported by your browser, or follow the platform steps below.'}
                    </p>
                  </>
                )}
              </div>

              <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0 md:min-w-[220px]">
                {mounted && isInstalled ? (
                  <Link
                    href="/dashboard"
                    className={cn(
                      buttonVariants({ variant: 'brand', size: 'lg' }),
                      'w-full justify-center font-bold gap-2'
                    )}
                  >
                    <ExternalLink className="size-4" />
                    <span>Open PayTrail</span>
                  </Link>
                ) : canPrompt ? (
                  <Button
                    type="button"
                    variant="brand"
                    size="lg"
                    disabled={isPrompting}
                    onClick={handleInstallClick}
                    className="w-full justify-center font-bold gap-2"
                  >
                    {isPrompting ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Download className="size-4" />
                    )}
                    <span>{isPrompting ? 'Opening prompt…' : 'Install PayTrail'}</span>
                  </Button>
                ) : (
                  <a
                    href="#platform-guides"
                    className={cn(
                      buttonVariants({ variant: 'brand', size: 'lg' }),
                      'w-full justify-center font-bold gap-2'
                    )}
                  >
                    <Download className="size-4" />
                    <span>See {mounted ? detectedPlatformLabel : 'Device'} Steps</span>
                  </a>
                )}

                <Link
                  href="/signup"
                  className={cn(
                    buttonVariants({ variant: 'outline', size: 'default' }),
                    'w-full justify-center gap-1.5 bg-transparent border-background/30 text-background hover:bg-background/10 hover:text-background font-semibold'
                  )}
                >
                  <span>Use in browser instead</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>

            {lastError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-xs sm:text-sm text-amber-200 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="size-4 shrink-0 mt-0.5" />
                  <span>{lastError}</span>
                </div>
                <button
                  type="button"
                  onClick={clearError}
                  aria-label="Dismiss error"
                  className="text-amber-200/80 hover:text-amber-100 p-0.5 cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>
            )}

            {mounted && !isSecureContext && (
              <div
                role="alert"
                className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-xs sm:text-sm text-red-200 flex items-start gap-2"
              >
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>
                  PWA installation requires HTTPS. Open <strong>https://www.paytrail.online/install</strong> to install securely.
                </span>
              </div>
            )}
          </div>

          {/* Live Feature-Detection Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <StatusReadinessPill
              label="HTTPS Secure"
              value={mounted ? (isSecureContext ? 'Verified' : 'Required') : 'Checking…'}
              ok={mounted ? isSecureContext : null}
            />
            <StatusReadinessPill
              label="Service Worker"
              value={
                mounted
                  ? platformInfo.supportsServiceWorker
                    ? 'Supported'
                    : 'Unavailable'
                  : 'Checking…'
              }
              ok={mounted ? platformInfo.supportsServiceWorker : null}
            />
            <StatusReadinessPill
              label="Install Prompt"
              value={mounted ? (canPrompt ? 'Ready now' : 'Manual steps') : 'Checking…'}
              ok={mounted ? canPrompt : null}
            />
            <StatusReadinessPill
              label="App Mode"
              value={mounted ? (isInstalled ? 'Installed' : 'Browser tab') : 'Checking…'}
              ok={mounted ? isInstalled : null}
            />
          </div>
        </div>
      </section>

      {/* Platform-by-Platform Instructions */}
      <section
        id="platform-guides"
        className="py-12 md:py-16 border-b-2 border-foreground/15 bg-secondary/20"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-4xl font-black tracking-tight text-foreground">
              Step-by-step installation guide
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Select your device below. We automatically highlight your detected platform when available.
            </p>
          </div>

          {/* Platform Tabs */}
          <div
            role="tablist"
            aria-label="Choose your device to view installation steps"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 rounded-2xl border-2 border-foreground bg-card p-1.5 shadow-hard"
          >
            {PLATFORM_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const isDetected = mounted && platformInfo.platform === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedTab(tab.id)}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition-all min-h-[44px] cursor-pointer touch-manipulation',
                    isActive
                      ? 'bg-foreground text-background shadow-xs'
                      : 'text-foreground/80 hover:text-foreground hover:bg-secondary/70'
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                  {isDetected && (
                    <span
                      className={cn(
                        'size-1.5 rounded-full shrink-0',
                        isActive ? 'bg-brand' : 'bg-brand'
                      )}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Windows Guide */}
          {activeTab === 'windows' && (
            <div role="tabpanel" className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-brand-dark">
                    Recommended on Windows
                  </div>
                  <h3 className="font-display text-xl font-black text-foreground">
                    Microsoft Edge
                  </h3>
                </div>
                <ol className="space-y-3 text-sm text-foreground/90">
                  <li className="flex items-start gap-3">
                    <StepBadge number={1} />
                    <span>Open <strong>paytrail.online</strong> in Microsoft Edge.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={2} />
                    <span>
                      Click the <strong>App available (Install)</strong> icon inside the right side of the address bar.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={3} />
                    <span>
                      Click <strong>Install</strong>. Choose whether to pin PayTrail to your <strong>Taskbar</strong> or <strong>Start Menu</strong>.
                    </span>
                  </li>
                </ol>
              </div>

              <div className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                    Windows Desktop
                  </div>
                  <h3 className="font-display text-xl font-black text-foreground">
                    Google Chrome
                  </h3>
                </div>
                <ol className="space-y-3 text-sm text-foreground/90">
                  <li className="flex items-start gap-3">
                    <StepBadge number={1} />
                    <span>Open <strong>paytrail.online</strong> in Google Chrome.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={2} />
                    <span>
                      Click the <strong>Install PayTrail</strong> icon on the right edge of the address bar.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={3} />
                    <span>
                      Click <strong>Install</strong> to open PayTrail in its own standalone desktop window with automatic updates.
                    </span>
                  </li>
                </ol>
              </div>

              <div className="rounded-2xl border-2 border-foreground/20 bg-card p-6 shadow-hard space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                    Fallback Menu
                  </div>
                  <h3 className="font-display text-xl font-black text-foreground">
                    Browser Menu
                  </h3>
                </div>
                <ol className="space-y-3 text-sm text-foreground/90">
                  <li className="flex items-start gap-3">
                    <StepBadge number={1} />
                    <span>
                      In Edge, click <strong>⋯</strong> → <strong>Apps</strong> → <strong>Install this site as an app</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={2} />
                    <span>
                      In Chrome or Brave, click <strong>⋮</strong> → <strong>Cast, save, and share</strong> → <strong>Install page as app…</strong>
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={3} />
                    <span>
                      If using Firefox on Windows, bookmark PayTrail or open it in Edge/Chrome for standalone app mode.
                    </span>
                  </li>
                </ol>
              </div>
            </div>
          )}

          {/* macOS Guide */}
          {activeTab === 'macos' && (
            <div role="tabpanel" className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-brand-dark">
                    macOS Sonoma or newer
                  </div>
                  <h3 className="font-display text-xl font-black text-foreground">Safari</h3>
                </div>
                <ol className="space-y-3 text-sm text-foreground/90">
                  <li className="flex items-start gap-3">
                    <StepBadge number={1} />
                    <span>Open <strong>paytrail.online</strong> in Safari.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={2} />
                    <span>
                      In the top menu bar, click <strong>File</strong> → <strong>Add to Dock…</strong> (or click Share → Add to Dock).
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={3} />
                    <span>
                      Click <strong>Add</strong> to keep PayTrail in your Dock and Spotlight search.
                    </span>
                  </li>
                </ol>
              </div>

              <div className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                    All macOS versions
                  </div>
                  <h3 className="font-display text-xl font-black text-foreground">
                    Chrome, Edge, or Brave
                  </h3>
                </div>
                <ol className="space-y-3 text-sm text-foreground/90">
                  <li className="flex items-start gap-3">
                    <StepBadge number={1} />
                    <span>Open <strong>paytrail.online</strong> in Chrome, Edge, or Brave.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={2} />
                    <span>
                      Click the <strong>Install</strong> icon inside the address bar, or open the browser menu → <strong>Install PayTrail</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={3} />
                    <span>
                      Confirm <strong>Install</strong>. PayTrail is added to <strong>Applications</strong> and your Dock.
                    </span>
                  </li>
                </ol>
              </div>
            </div>
          )}

          {/* Android Guide */}
          {activeTab === 'android' && (
            <div role="tabpanel" className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-brand-dark">
                    Recommended on Android
                  </div>
                  <h3 className="font-display text-xl font-black text-foreground">
                    Chrome, Edge, or Samsung Internet
                  </h3>
                </div>
                <ol className="space-y-3 text-sm text-foreground/90">
                  <li className="flex items-start gap-3">
                    <StepBadge number={1} />
                    <span>
                      Open <strong>paytrail.online</strong> in a supported browser (exit Instagram/WhatsApp in-app browser first).
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={2} />
                    <span>
                      Tap <strong>Install PayTrail</strong> above if the native prompt is available — or tap the browser <strong>⋮ menu</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={3} />
                    <span>
                      Choose <strong>Install app</strong> and confirm. PayTrail launches full-screen with app shortcuts for New Deal, Invoices &amp; TDS Calculator.
                    </span>
                  </li>
                </ol>
              </div>

              <div className="rounded-2xl border-2 border-foreground/20 bg-card p-6 shadow-hard space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                    Fallback Option
                  </div>
                  <h3 className="font-display text-xl font-black text-foreground">
                    Add to Home Screen
                  </h3>
                </div>
                <ol className="space-y-3 text-sm text-foreground/90">
                  <li className="flex items-start gap-3">
                    <StepBadge number={1} />
                    <span>
                      If your browser shows <strong>Add to Home screen</strong> instead of <strong>Install app</strong>, tap it.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={2} />
                    <span>
                      Tap <strong>Add</strong> and confirm to place the PayTrail icon on your Home Screen.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <StepBadge number={3} />
                    <span>
                      Note: Firefox on Android uses <strong>⋮ → Install</strong> when available, or <strong>Add to Home screen</strong>.
                    </span>
                  </li>
                </ol>
              </div>
            </div>
          )}

          {/* iOS / iPadOS Guide */}
          {activeTab === 'ios' && (
            <div role="tabpanel" className="rounded-2xl border-2 border-foreground bg-card p-6 sm:p-8 shadow-hard space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-brand-dark">
                    iPhone &amp; iPad
                  </div>
                  <h3 className="font-display text-2xl font-black text-foreground">
                    Install via Safari Share menu
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary border border-border text-xs font-mono text-muted-foreground">
                  No automatic popup API on iOS
                </span>
              </div>

              <p className="text-sm text-muted-foreground leading-relaxed">
                Apple does not support the automatic <code>beforeinstallprompt</code> popup on iPhone or iPad. Adding PayTrail through Safari gives you the exact same standalone full-screen experience.
              </p>

              <ol className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-foreground/90">
                <li className="rounded-xl border border-border bg-secondary/40 p-4 flex items-start gap-3">
                  <StepBadge number={1} />
                  <span>
                    Open <strong>paytrail.online</strong> in <strong>Safari</strong> (not inside Instagram or WhatsApp).
                  </span>
                </li>
                <li className="rounded-xl border border-border bg-secondary/40 p-4 flex items-start gap-3">
                  <StepBadge number={2} />
                  <span>
                    Tap the <strong>Share</strong> icon (square with an upward arrow) in the Safari toolbar.
                  </span>
                </li>
                <li className="rounded-xl border border-border bg-secondary/40 p-4 flex items-start gap-3">
                  <StepBadge number={3} />
                  <span>
                    Scroll down, tap <strong>Add to Home Screen</strong>, verify the name <strong>PayTrail</strong>, then tap <strong>Add</strong>.
                  </span>
                </li>
              </ol>
            </div>
          )}

          {/* Other / Unsupported Browser Guide */}
          {activeTab === 'other' && (
            <div role="tabpanel" className="rounded-2xl border-2 border-foreground bg-card p-6 sm:p-8 shadow-hard space-y-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                  Other or Unsupported Browsers
                </div>
                <h3 className="font-display text-2xl font-black text-foreground">
                  Programmatic installation is not supported in every browser
                </h3>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Some desktop browsers (such as older Firefox builds or privacy-hardened browsers) and embedded app webviews do not expose standalone PWA installation APIs. PayTrail still works 100% in any modern browser tab.
              </p>
              <ul className="space-y-2.5 text-sm text-foreground/90">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    For the best standalone desktop app experience, open <strong>paytrail.online/install</strong> in <strong>Microsoft Edge</strong>, <strong>Google Chrome</strong>, or <strong>Safari</strong> (macOS Sonoma+).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    Or simply bookmark <strong>https://www.paytrail.online/dashboard</strong> for instant one-click access without installing anything.
                  </span>
                </li>
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Why Install + Privacy Guarantee */}
      <section className="py-12 md:py-16 border-b-2 border-foreground/15">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-2xl border-2 border-foreground/20 bg-card p-5 space-y-2">
              <Monitor className="size-5 text-brand" />
              <h3 className="font-display text-lg font-bold text-foreground">
                Dedicated app window
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Launch straight into your deals, invoices, and payment follow-ups without browser tabs or distractions.
              </p>
            </div>
            <div className="rounded-2xl border-2 border-foreground/20 bg-card p-5 space-y-2">
              <RefreshCw className="size-5 text-brand" />
              <h3 className="font-display text-lg font-bold text-foreground">
                Silent automatic updates
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Every new feature and tax rule ships automatically — no manual re-downloads or store waiting periods.
              </p>
            </div>
            <div className="rounded-2xl border-2 border-foreground/20 bg-card p-5 space-y-2">
              <ShieldCheck className="size-5 text-emerald-600" />
              <h3 className="font-display text-lg font-bold text-foreground">
                Strict financial isolation
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Only safe visual shell assets are cached. Your deals, invoices, auth tokens, and bank details always stay live and are never cached offline.
              </p>
            </div>
          </div>

          {/* Troubleshooting Accordion */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <HelpCircle className="size-5 text-brand" />
              <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-foreground">
                Troubleshooting
              </h2>
            </div>

            <div className="space-y-2.5">
              {TROUBLESHOOTING_ITEMS.map((item) => {
                const isOpen = openFaqId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border-2 border-foreground/20 bg-card overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-secondary/40 transition-colors cursor-pointer"
                    >
                      <span className="font-display font-bold text-sm sm:text-base text-foreground">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={cn(
                          'size-4 shrink-0 text-muted-foreground transition-transform duration-150',
                          isOpen && 'rotate-180 text-brand'
                        )}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-xs sm:text-sm text-muted-foreground leading-relaxed border-t border-border/60 pt-3">
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Clear Links Back to PayTrail */}
          <div className="rounded-2xl border-2 border-foreground bg-card p-6 sm:p-8 shadow-hard flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <h3 className="font-display text-xl font-black text-foreground">
                Ready to get started with PayTrail?
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Explore the live demo, try free creator tools, or head back to the homepage.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/"
                className={cn(buttonVariants({ variant: 'neo', size: 'default' }), 'font-semibold')}
              >
                Home
              </Link>
              <Link
                href="/demo"
                className={cn(buttonVariants({ variant: 'neo', size: 'default' }), 'font-semibold')}
              >
                Live Demo
              </Link>
              <Link
                href="/tools"
                className={cn(buttonVariants({ variant: 'neo', size: 'default' }), 'font-semibold')}
              >
                Free Tools
              </Link>
              <Link
                href="/signup"
                className={cn(
                  buttonVariants({ variant: 'brand', size: 'default' }),
                  'font-bold gap-1.5'
                )}
              >
                Get started free
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
