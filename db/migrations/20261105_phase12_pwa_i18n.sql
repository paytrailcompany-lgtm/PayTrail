-- ==============================================================================
-- PayTrail Database Migration: Phase 12 - PWA & Creator Multilingual Support
-- Adds preferred_locale to profiles for seamless multilingual experience across devices
-- ==============================================================================

-- 1. Add preferred_locale column to profiles table
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'profiles'
          AND column_name = 'preferred_locale'
    ) THEN
        ALTER TABLE public.profiles
        ADD COLUMN preferred_locale TEXT NOT NULL DEFAULT 'en'
        CHECK (preferred_locale IN ('en', 'hi', 'hi-en'));
    END IF;
END $$;

COMMENT ON COLUMN public.profiles.preferred_locale IS 'Preferred UI language: en (English), hi (Devanagari Hindi), or hi-en (Hinglish)';
