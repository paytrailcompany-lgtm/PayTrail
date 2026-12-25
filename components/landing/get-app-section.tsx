'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  Download,
  Monitor,
  Smartphone,
  Share,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type PlatformTab = 'desktop' | 'android' | 'ios';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const emptySubscribe = () => () => {};

function getStandaloneSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const mediaStandalone = window.matchMedia?.('(display-mode: standalone)').matches;
    const iosStandalone = Boolean(
      (window.navigator as Navigator & { standalone?: boolean }).standalone
    );
    return Boolean(mediaStandalone || iosStandalone);
  } catch {
    return false;
  }
}

function detectDefaultPlatform(): PlatformTab {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  if (/android/.test(ua)) return 'android';
  return 'desktop';
}

export function normalizeSafeApkUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export const normalizeSafeDownloadUrl = normalizeSafeApkUrl;

export interface GetAppSectionProps {
  androidApkUrl?: string | null;
  windowsAppUrl?: string | null;
}

export function GetAppSection({ androidApkUrl, windowsAppUrl }: GetAppSectionProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const isStandalone = useSyncExternalStore(emptySubscribe, getStandaloneSnapshot, () => false);
  const detectedTab = useSyncExternalStore(
    emptySubscribe,
    detectDefaultPlatform,
    () => 'desktop' as const
  );

  const [selectedTab, setSelectedTab] = useState<PlatformTab | null>(null);
  const activeTab: PlatformTab = selectedTab ?? detectedTab;
  const setActiveTab = (tab: PlatformTab) => setSelectedTab(tab);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installState, setInstallState] = useState<'idle' | 'installed' | 'dismissed' | 'guide'>(
    'idle'
  );

  const resolvedApkUrl = normalizeSafeApkUrl(
    androidApkUrl ?? process.env.NEXT_PUBLIC_ANDROID_APK_URL
  );
  const resolvedWindowsUrl = normalizeSafeDownloadUrl(
    windowsAppUrl ?? process.env.NEXT_PUBLIC_WINDOWS_APP_URL
  );

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setInstallState('installed');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      setInstallState('guide');
      return;
    }
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallState('installed');
      } else {
        setInstallState('dismissed');
      }
      setDeferredPrompt(null);
    } catch {
      setInstallState('guide');
    }
  };

  const tabs: Array<{ id: PlatformTab; label: string; icon: typeof Monitor }> = [
    { id: 'desktop', label: 'PC / Laptop', icon: Monitor },
    { id: 'android', label: 'Android', icon: Smartphone },
    { id: 'ios', label: 'iPhone / iPad', icon: Share },
  ];

  return (
    <section
      id="app"
      className="py-12 md:py-16 border-b-2 border-foreground/15 bg-secondary/20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            <Download className="size-3.5" />
            Use in Browser or Install as an App
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground">
            Get PayTrail on every device
          </h2>
          <p className="text-base text-muted-foreground leading-relaxed max-w-2xl mx-auto">
            Keep using PayTrail in your browser — or install it as a dedicated standalone app on your desktop, laptop, Android phone, or iPhone for faster one-tap access.
          </p>
        </div>

        {/* Main Card */}
        <div className="max-w-5xl mx-auto rounded-2xl border-2 border-foreground bg-card shadow-hard-lg overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Column: Primary Install Action & Benefits */}
            <div className="lg:col-span-5 p-6 sm:p-8 bg-foreground text-background flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-brand/20 border border-brand/40 text-brand text-[11px] font-mono font-bold uppercase tracking-wider">
                  <Sparkles className="size-3" />
                  Standalone App Experience
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-black tracking-tight leading-tight">
                  Same PayTrail account. Faster native feel.
                </h3>
                <ul className="space-y-2.5 text-xs sm:text-sm text-background/85">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="size-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Opens in its own clean window without browser tabs or clutter</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <RefreshCw className="size-4 text-brand shrink-0 mt-0.5" />
                    <span>Auto-updates silently whenever new features ship</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="size-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Private financial data always stays live &amp; never cached offline</span>
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                {mounted && (isStandalone || installState === 'installed') ? (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="size-4 shrink-0" />
                    <span>PayTrail App is already installed on this device</span>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="brand"
                    size="lg"
                    onClick={handleInstallClick}
                    className="w-full font-bold justify-center gap-2 min-h-[48px] touch-manipulation"
                  >
                    <Download className="size-4" />
                    {deferredPrompt ? 'Install PayTrail App' : 'How to Install App'}
                  </Button>
                )}

                {installState === 'guide' && (
                  <p className="text-[11px] font-mono text-background/75 leading-relaxed">
                    Follow the quick steps for your device on the right — it takes under 15 seconds.
                  </p>
                )}

                {resolvedApkUrl ? (
                  <div className="space-y-1.5">
                    <a
                      href={resolvedApkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'default' }),
                        'w-full justify-center gap-2 min-h-[44px] bg-transparent border-background/30 text-background hover:bg-background/10 hover:text-background font-semibold touch-manipulation'
                      )}
                    >
                      <Smartphone className="size-4" />
                      <span>Download Android APK</span>
                      <ExternalLink className="size-3.5" />
                    </a>
                    <p className="text-[11px] font-mono text-background/65 text-center">
                      Android phones only &bull; On PC/Mac, use the Install button above
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] font-mono text-background/65 text-center">
                    Direct Android APK coming soon &bull; Use instant install on any phone or PC today
                  </p>
                )}

                {resolvedWindowsUrl && (
                  <div className="space-y-1.5">
                    <a
                      href={resolvedWindowsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'default' }),
                        'w-full justify-center gap-2 min-h-[44px] bg-transparent border-background/30 text-background hover:bg-background/10 hover:text-background font-semibold touch-manipulation'
                      )}
                    >
                      <Monitor className="size-4" />
                      <span>Download for Windows</span>
                      <ExternalLink className="size-3.5" />
                    </a>
                    <p className="text-[11px] font-mono text-background/60 text-center">
                      Tip: Chrome/Edge Install above needs zero certificate trust steps
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Platform Tabs & Step-by-Step */}
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col gap-6">
              <div
                role="tablist"
                aria-label="Choose your device platform"
                className="grid grid-cols-3 gap-2 rounded-xl border-2 border-foreground bg-secondary/60 p-1"
              >
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2.5 text-xs font-bold transition-all min-h-[44px] touch-manipulation',
                        isActive
                          ? 'bg-foreground text-background shadow-xs'
                          : 'text-foreground/75 hover:text-foreground'
                      )}
                    >
                      <Icon className="size-3.5 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {activeTab === 'desktop' && (
                <div role="tabpanel" className="space-y-4">
                  <div className="space-y-1">
                    <h4 className="font-display text-lg font-bold text-foreground">
                      Install on Windows, Mac, or Linux
                    </h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {resolvedWindowsUrl ? (
                        <>
                          Works best in <strong>Google Chrome</strong>, <strong>Microsoft Edge</strong>, or <strong>Brave</strong> with a Start Menu / Dock icon — or grab the optional Windows package on the left.
                        </>
                      ) : (
                        <>
                          Works best in <strong>Google Chrome</strong>, <strong>Microsoft Edge</strong>, or <strong>Brave</strong>. Runs in its own window with a Start Menu / Dock icon — no APK needed on desktop.
                        </>
                      )}
                    </p>
                  </div>
                  <ol className="space-y-3 text-xs sm:text-sm text-foreground">
                    <li className="flex items-start gap-3">
                      <span className="size-6 rounded-lg bg-brand text-brand-foreground font-mono font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <span>
                        Click <strong>Install PayTrail App</strong> (left) or the <strong>Install icon</strong> on the right side of your browser address bar.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="size-6 rounded-lg bg-brand text-brand-foreground font-mono font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <span>
                        Confirm <strong>Install</strong> — PayTrail opens immediately in its own standalone desktop window.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="size-6 rounded-lg bg-brand text-brand-foreground font-mono font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                        3
                      </span>
                      <span>
                        Pin it to your taskbar or Dock for one-click access to deals, invoices, and reminders.
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              {activeTab === 'android' && (
                <div role="tabpanel" className="space-y-4">
                  <div className="space-y-1">
                    <h4 className="font-display text-lg font-bold text-foreground">
                      Install on Android Phone or Tablet
                    </h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {resolvedApkUrl
                        ? 'Install instantly through Chrome with automatic updates, or download the direct Android APK package.'
                        : 'Install instantly through Chrome as a full-screen app with automatic updates. A signed direct APK package is coming soon.'}
                    </p>
                  </div>
                  <ol className="space-y-3 text-xs sm:text-sm text-foreground">
                    <li className="flex items-start gap-3">
                      <span className="size-6 rounded-lg bg-brand text-brand-foreground font-mono font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <span>
                        Open <strong>paytrail.online</strong> in <strong>Chrome</strong> and tap the <strong>⋮ menu</strong> (top-right).
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="size-6 rounded-lg bg-brand text-brand-foreground font-mono font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <span>
                        Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>) and confirm.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="size-6 rounded-lg bg-brand text-brand-foreground font-mono font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                        3
                      </span>
                      <span>
                        Launch PayTrail from your app drawer — complete with quick shortcuts for New Deal, Invoice Generator &amp; TDS Calculator.
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              {activeTab === 'ios' && (
                <div role="tabpanel" className="space-y-4">
                  <div className="space-y-1">
                    <h4 className="font-display text-lg font-bold text-foreground">
                      Install on iPhone or iPad (Safari)
                    </h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Apple devices do not use APK files — add PayTrail straight to your Home Screen from Safari for a full-screen app experience.
                    </p>
                  </div>
                  <ol className="space-y-3 text-xs sm:text-sm text-foreground">
                    <li className="flex items-start gap-3">
                      <span className="size-6 rounded-lg bg-brand text-brand-foreground font-mono font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <span>
                        Open <strong>paytrail.online</strong> in <strong>Safari</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="size-6 rounded-lg bg-brand text-brand-foreground font-mono font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <span>
                        Tap the <strong>Share</strong> button at the bottom of the screen.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="size-6 rounded-lg bg-brand text-brand-foreground font-mono font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                        3
                      </span>
                      <span>
                        Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              <div className="mt-auto rounded-xl border border-border bg-secondary/40 p-3.5 text-[11px] font-mono text-muted-foreground flex items-center gap-2">
                <ShieldCheck className="size-4 text-emerald-600 shrink-0" />
                <span>
                  Note: APK files are Android-only — PC &amp; Mac users get a native standalone desktop app directly via Chrome/Edge install.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
