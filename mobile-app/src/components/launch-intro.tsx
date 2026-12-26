import * as React from 'react';

/**
 * Signature cold-launch PayTrail brand intro overlay.
 * Plays once per app boot (~1.4s total) while AuthProvider restores the session underneath,
 * then smoothly fades out without blocking navigation.
 */
export function LaunchIntro() {
  const [phase, setPhase] = React.useState<'show' | 'exit' | 'done'>(() => {
    if (typeof window === 'undefined') return 'done';
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return reduced ? 'done' : 'show';
  });

  React.useEffect(() => {
    if (phase === 'done') return;

    const exitTimer = window.setTimeout(() => setPhase('exit'), 1120);
    const doneTimer = window.setTimeout(() => setPhase('done'), 1500);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B0B0B] text-[#FAF7F2] px-6 ${
        phase === 'exit' ? 'pt-splash-exit pointer-events-none' : ''
      }`}
    >
      {/* Subtle warm brand glow */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-80 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(255,90,31,0.22) 0%, rgba(255,90,31,0.06) 45%, transparent 72%)',
        }}
      />

      <div className="relative flex flex-col items-center gap-5">
        {/* Animated Halo Ring + PayTrail Mark */}
        <div className="relative flex items-center justify-center">
          <div className="pt-splash-ring absolute size-24 rounded-3xl border-2 border-[#FF5A1F]/70" />
          <div className="pt-splash-logo size-20 rounded-3xl bg-white border border-white/15 shadow-[0_18px_48px_-12px_rgba(255,90,31,0.45)] flex items-center justify-center p-2.5 overflow-hidden">
            <img
              src="./logo-mark.webp"
              alt="PayTrail"
              className="w-full h-full object-contain"
            />
          </div>
        </div>

        {/* Wordmark + Tagline */}
        <div className="text-center space-y-1 pt-fade-up pt-s3">
          <p className="font-display text-3xl font-black tracking-tight text-[#FAF7F2]">
            Pay<span className="text-[#FF5A1F]">Trail</span>
          </p>
          <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-zinc-400">
            Creator Finance
          </p>
        </div>

        {/* Minimal Loading Sweep */}
        <div className="w-28 h-1 rounded-full bg-white/10 overflow-hidden mt-2">
          <div className="pt-splash-bar h-full w-full rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#FF9A68]" />
        </div>
      </div>
    </div>
  );
}
