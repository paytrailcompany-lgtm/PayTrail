import { z } from 'zod';

export const ideaInputSchema = z
  .object({
    niche: z.string().trim().min(2, 'Niche is required').max(60, 'Niche must be under 60 characters'),
    platform: z.enum(['reels', 'shorts', 'youtube', 'x']),
    audience: z.string().trim().min(2, 'Target audience is required').max(100, 'Audience must be under 100 characters'),
    format: z.enum(['talking_head', 'storytime', 'tutorial', 'carousel', 'skit_humor']),
  })
  .strict();

export type IdeaInput = z.infer<typeof ideaInputSchema>;

export const ideaItemSchema = z.object({
  title: z.string().min(5),
  hookLine: z.string().min(10),
  outline: z.array(z.string()).min(3).max(6),
  suggestedFormat: z.string(),
  rationale: z.string().optional(),
});

export const ideaOutputSchema = z.object({
  ideas: z.array(ideaItemSchema).min(3).max(5),
});

export type IdeaOutput = z.infer<typeof ideaOutputSchema>;

export const captionInputSchema = z
  .object({
    topic: z.string().trim().min(3, 'Topic must be at least 3 characters').max(300, 'Topic must be under 300 characters'),
    platform: z.enum(['instagram', 'youtube', 'linkedin', 'x']),
    tone: z.enum(['funny', 'bold', 'emotional', 'professional', 'hinglish']),
    length: z.enum(['short', 'medium', 'long']),
    callToAction: z.string().trim().max(100).optional().default('Save for later'),
  })
  .strict();

export type CaptionInput = z.infer<typeof captionInputSchema>;

export const captionVariationSchema = z.object({
  label: z.string(), // e.g. "Hook-Forward", "Story/Relatable", "Direct & Punchy"
  text: z.string(),
  cta: z.string(),
  suggestedHashtags: z.array(z.string()),
});

export const captionOutputSchema = z.object({
  variations: z.array(captionVariationSchema).min(3).max(3),
});

export type CaptionOutput = z.infer<typeof captionOutputSchema>;

export const hashtagInputSchema = z
  .object({
    niche: z.string().trim().min(2, 'Niche is required').max(60, 'Niche must be under 60 characters'),
    topic: z.string().trim().min(2, 'Topic is required').max(100, 'Topic must be under 100 characters'),
    platform: z.enum(['instagram', 'youtube', 'linkedin', 'x']),
  })
  .strict();

export type HashtagInput = z.infer<typeof hashtagInputSchema>;

export const hashtagGroupSchema = z.object({
  name: z.string(),
  purpose: z.string(),
  tags: z.array(z.string()),
});

export const hashtagOutputSchema = z.object({
  broad: z.array(z.string()).min(4).max(8),
  midSize: z.array(z.string()).min(5).max(10),
  niche: z.array(z.string()).min(5).max(10),
  groups: z.array(hashtagGroupSchema).min(2).max(4),
  disclaimer: z.string(),
});

export type HashtagOutput = z.infer<typeof hashtagOutputSchema>;

