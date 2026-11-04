-- Phase 9: Theme Preference Persistence
-- Adds theme_preference column to profiles table with system/light/dark validation

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS theme_preference TEXT DEFAULT 'system'
CHECK (theme_preference IN ('system', 'light', 'dark'));

COMMENT ON COLUMN public.profiles.theme_preference IS 'Creator UI theme preference: system (Default), light, or dark.';
