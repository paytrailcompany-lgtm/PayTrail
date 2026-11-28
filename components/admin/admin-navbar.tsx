'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  MessageSquare,
  FileEdit,
  ShieldCheck,
  ShieldAlert,
  Inbox,
  Bell,
  ScrollText,
  Activity,
  Lock,
  LogOut,
} from 'lucide-react';

interface AdminNavbarProps {
  ownerEmail?: string;
}

const NAV_ITEMS = [
  { href: '/admin/overview', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/billing', label: 'Billing', icon: CreditCard },
  { href: '/admin/whatsapp', label: 'WhatsApp & Cron', icon: MessageSquare },
  { href: '/admin/content', label: 'Content', icon: FileEdit },
  { href: '/admin/moderation', label: 'Moderation', icon: ShieldCheck },
  { href: '/admin/support', label: 'Support', icon: Inbox },
  { href: '/admin/announcements', label: 'Announcements', icon: Bell },
  { href: '/admin/audit', label: 'Audit Trail', icon: ScrollText },
  { href: '/admin/breach-register', label: 'Breach Register', icon: ShieldAlert },
  { href: '/admin/health', label: 'Health', icon: Activity },
];

export function AdminNavbar({ ownerEmail }: AdminNavbarProps) {
  const pathname = usePathname();

  return (
    <header className="border-b border-zinc-800 bg-zinc-950/90 backdrop-blur sticky top-0 z-40">
      {/* Top Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Link href="/admin/overview" className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF5A1F]" />
            <span className="font-bold text-sm tracking-tight text-zinc-100">
              PayTrail <span className="text-[#FF5A1F]">Admin</span>
            </span>
          </Link>

          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            AAL2 • Owner Only
          </span>
        </div>

        <div className="flex items-center space-x-3 text-xs">
          {ownerEmail && (
            <span className="hidden md:inline text-zinc-400 font-mono">
              {ownerEmail}
            </span>
          )}
          <Link
            href="/dashboard"
            className="text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            Switch to Creator Dashboard &rarr;
          </Link>
        </div>
      </div>

      {/* Horizontal Navigation Rail */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-zinc-800/60 overflow-x-auto no-scrollbar">
        <nav className="flex space-x-1 sm:space-x-2 py-1.5" aria-label="Admin Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href !== '/admin/overview' && pathname.startsWith(item.href));

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#FF5A1F]/10 text-[#FF5A1F] border border-[#FF5A1F]/20'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
