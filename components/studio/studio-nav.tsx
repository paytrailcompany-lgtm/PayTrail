'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Sparkles,
  BookOpen,
  Anchor,
  Lightbulb,
  FileText,
  Hash,
  Bookmark,
  Lock,
} from 'lucide-react';
import type { NormalizedPlanId } from '@/lib/plans';

interface StudioNavProps {
  plan: NormalizedPlanId;
}

export function StudioNav({ plan }: StudioNavProps) {
  const pathname = usePathname();

  const isPro = plan === 'pro';
  const isBasicOrPro = plan === 'basic' || plan === 'pro';

  const NAV_ITEMS = [
    {
      href: '/studio',
      label: 'Studio Hub',
      icon: Sparkles,
      exact: true,
      locked: false,
    },
    {
      href: '/studio/guide',
      label: 'Viral Guide',
      icon: BookOpen,
      exact: false,
      locked: false,
    },
    {
      href: '/studio/hooks',
      label: 'Hook Library',
      icon: Anchor,
      exact: false,
      locked: false,
    },
    {
      href: '/studio/ideas',
      label: 'Idea Generator',
      icon: Lightbulb,
      exact: false,
      locked: !isPro,
      badge: isPro ? null : 'Pro',
    },
    {
      href: '/studio/captions',
      label: 'Captions',
      icon: FileText,
      exact: false,
      locked: !isBasicOrPro,
      badge: isBasicOrPro ? null : 'Basic+',
    },
    {
      href: '/studio/hashtags',
      label: 'Hashtags',
      icon: Hash,
      exact: false,
      locked: !isBasicOrPro,
      badge: isBasicOrPro ? null : 'Basic+',
    },
    {
      href: '/studio/saved',
      label: 'Saved & Folders',
      icon: Bookmark,
      exact: false,
      locked: false,
    },
  ];

  return (
    <div className="w-full border-b border-border bg-card/60 backdrop-blur-xs">
      <div className="w-full max-w-[1680px] mx-auto px-[clamp(16px,2.5vw,40px)]">
        <nav className="flex items-center gap-1.5 overflow-x-auto py-2.5 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 text-xs">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 px-3.5 py-2 sm:px-3 sm:py-1.5 rounded-lg font-medium transition-all shrink-0 min-h-[40px] sm:min-h-0 touch-manipulation ${
                  isActive
                    ? 'bg-foreground text-background font-bold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                }`}
              >
                <Icon className={`size-3.5 ${isActive ? 'text-brand' : ''}`} />
                <span>{item.label}</span>
                {item.locked && (
                  <Lock className="size-2.5 text-muted-foreground/80 ml-0.5" />
                )}
                {item.badge && (
                  <span
                    className={`ml-1 px-1.5 py-0.5 rounded text-xs font-mono font-bold leading-tight ${
                      item.badge === 'Pro'
                        ? 'bg-brand-tint text-brand-dark border border-brand/30'
                        : 'bg-secondary text-foreground/70'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

