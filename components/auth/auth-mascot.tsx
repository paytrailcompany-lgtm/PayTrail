'use client';

import * as React from 'react';
import Image from 'next/image';

export type AuthMascotPose = 'login' | 'signup' | 'forgot-password' | 'neutral';

interface AuthMascotProps {
  pose: AuthMascotPose;
  /** Set to true once transparent WebP assets are placed in /public/images/auth/ */
  available?: boolean;
}

const MASCOT_SRC: Record<AuthMascotPose, string> = {
  login: '/images/auth/login.webp',
  signup: '/images/auth/signup.webp',
  'forgot-password': '/images/auth/forgot-password.webp',
  neutral: '/images/auth/neutral.webp',
};

/**
 * Decorative mascot slot for PayTrail auth screens.
 * Renders a transparent WebP cutout with gentle breathing motion and a soft contact shadow
 * overlapping the split-panel edge. Falls back to null when no transparent asset is present.
 */
export function AuthMascot({ pose, available = false }: AuthMascotProps) {
  if (!available) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none relative flex flex-col items-center justify-end"
    >
      <div className="animate-auth-breathe">
        <Image
          src={MASCOT_SRC[pose]}
          alt=""
          width={320}
          height={420}
          priority={pose === 'login'}
          className="w-[260px] xl:w-[300px] h-auto object-contain"
        />
      </div>
      {/* Soft Contact Shadow */}
      <div className="w-40 h-3.5 rounded-full bg-black/15 dark:bg-black/45 blur-md -mt-2" />
    </div>
  );
}
