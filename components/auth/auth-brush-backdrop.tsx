import * as React from 'react';

/**
 * Decorative layered SVG brush-stroke backdrop with subtle grain texture
 * and radial glow tuned for both light and dark PayTrail auth surfaces.
 */
export function AuthBrushBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Soft Radial Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full bg-radial from-[#FF5A1F]/22 via-[#FF7A30]/8 to-transparent dark:from-[#FF5A1F]/16 dark:via-[#FF7A30]/5 blur-2xl" />

      {/* Layered Hand-Painted Brush-Stroke SVG Paths */}
      <svg
        viewBox="0 0 800 800"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full opacity-[0.24] dark:opacity-[0.14]"
      >
        <defs>
          <linearGradient id="authBrushGradPrimary" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF5A1F" />
            <stop offset="55%" stopColor="#FF7A30" />
            <stop offset="100%" stopColor="#FFB084" />
          </linearGradient>
          <linearGradient id="authBrushGradSecondary" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF7A30" />
            <stop offset="100%" stopColor="#FF5A1F" />
          </linearGradient>
          <filter id="authBrushGrain" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.8"
              numOctaves="3"
              stitchTiles="stitch"
              result="noise"
            />
            <feColorMatrix type="saturate" values="0" in="noise" result="monoNoise" />
            <feComponentTransfer in="monoNoise" result="softNoise">
              <feFuncA type="linear" slope="0.06" />
            </feComponentTransfer>
          </filter>
        </defs>

        {/* Upper sweeping brush stroke */}
        <path
          d="M-60,120 C140,35 330,210 585,95 C715,36 815,85 860,130 L860,235 C700,175 510,270 295,215 C115,170 -60,255 -60,255 Z"
          fill="url(#authBrushGradPrimary)"
        />
        {/* Accent tapered stroke */}
        <path
          d="M40,260 C210,225 385,305 590,230 C690,192 785,215 840,245 L840,275 C755,250 675,240 570,272 C370,335 190,260 40,285 Z"
          fill="url(#authBrushGradSecondary)"
          opacity="0.45"
        />
        {/* Lower sweeping brush stroke */}
        <path
          d="M-70,635 C150,555 395,690 645,585 C745,545 825,575 870,615 L870,770 C670,705 415,775 180,725 C40,695 -70,745 -70,745 Z"
          fill="url(#authBrushGradPrimary)"
        />
      </svg>

      {/* Subtle Grain Overlay */}
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.04] dark:opacity-[0.06] mix-blend-multiply dark:mix-blend-screen"
        aria-hidden="true"
      >
        <filter id="authPaperGrain">
          <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#authPaperGrain)" />
      </svg>
    </div>
  );
}
