import React from 'react';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { getSystemHealthMetrics } from './actions';
import {
  Activity,
  Database,
  Mail,
  MessageSquare,
  Server,
  ShieldCheck,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminHealthPage() {
  await getVerifiedAdminContext();
  const metrics = await getSystemHealthMetrics();

  const services = [
    {
      name: 'PostgreSQL Database',
      desc: 'Supabase PostgreSQL relational cluster with RLS enforcement',
      status: metrics.dbStatus,
      latency: `${metrics.dbLatency}ms`,
      icon: Database,
    },
    {
      name: 'Authentication Engine',
      desc: 'Supabase Auth with AAL2 TOTP Multi-Factor Assurance',
      status: metrics.authStatus,
      latency: 'Healthy',
      icon: ShieldCheck,
    },
    {
      name: 'Email Delivery Gateway',
      desc: 'Resend transactional pipeline (Domain notifications & alerts)',
      status: metrics.resendStatus,
      latency: metrics.resendStatus === 'operational' ? 'Connected' : 'Missing API Key',
      icon: Mail,
    },
    {
      name: 'Meta WhatsApp WABA Engine',
      desc: 'Meta Cloud API outbound invoice alerts and sweep reminders',
      status: metrics.whatsappStatus,
      latency: metrics.whatsappStatus === 'operational' ? 'Configured' : 'Missing Token / Phone ID',
      icon: MessageSquare,
    },
    {
      name: 'Shared Rate Limiting Store',
      desc: 'Upstash Redis persistent distributed key-value cache (Fail-closed in production)',
      status: metrics.redisStatus,
      latency: metrics.redisLatencyText,
      icon: Server,
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="pb-6 border-b border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">System Telemetry & Health</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Live operational status of core infrastructure, third-party provider integrations, and runtime resources.
        </p>
      </div>

      {/* Global Status Banner */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">All Core Systems Operational</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Node.js {process.version} &bull; Environment: {process.env.NODE_ENV || 'development'}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-4 text-xs font-mono text-zinc-400">
          <div>
            RSS: <span className="text-zinc-200">{metrics.rssMB} MB</span>
          </div>
          <div>
            Heap: <span className="text-zinc-200">{metrics.heapUsedMB} MB</span>
          </div>
        </div>
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {services.map((svc) => {
          const Icon = svc.icon;
          const isOperational = svc.status === 'operational';
          const isWarning = svc.status === 'not_configured' || svc.status === 'fallback_memory';

          return (
            <div
              key={svc.name}
              className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-300">
                    <Icon className="w-4 h-4 text-[#FF5A1F]" />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-100">{svc.name}</h3>
                    <p className="text-[10px] text-zinc-500">{svc.desc}</p>
                  </div>
                </div>

                <span
                  className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                    isOperational
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : isWarning
                      ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      : 'bg-red-500/10 text-red-400 border border-red-500/20'
                  }`}
                >
                  {svc.status.replace('_', ' ')}
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 pt-1 border-t border-zinc-800/60">
                <span>Metric / State:</span>
                <span className="text-zinc-200 font-semibold">{svc.latency}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
