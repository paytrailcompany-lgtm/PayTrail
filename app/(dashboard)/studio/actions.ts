'use server';

import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import type { Json } from '@/lib/types/database';
import { headers } from 'next/headers';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/security/ratelimit';
import {
  checkAndConsumeStudioQuota,
  assertCanSaveStudioItem,
  assertStudioFeatureAccess,
  StudioAccessError,
  StudioQuotaExceededError,
} from '@/lib/security/studio-access';
import {
  generateContentIdeas,
  generateCaptions,
  generateHashtags,
  AiServiceError,
} from '@/lib/ai/gemini';
import {
  ideaInputSchema,
  captionInputSchema,
  hashtagInputSchema,
  type IdeaOutput,
  type CaptionOutput,
  type HashtagOutput,
} from '@/lib/ai/validations';
import { ContentSafetyError } from '@/lib/ai/safety';
import { revalidatePath } from 'next/cache';
import { createSafeActionError } from '@/lib/security/safe-errors';

export interface StudioActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  refId?: string;
  quotaRemaining?: number;
}

/**
 * Enforces per-IP (15/min) and per-User (10/min) sliding-window rate limits.
 */
async function assertStudioRateLimits(userId: string): Promise<void> {
  const reqHeaders = await headers();
  const clientIp =
    reqHeaders.get('x-forwarded-for')?.split(',')[0].trim() ||
    reqHeaders.get('x-real-ip') ||
    '127.0.0.1';

  // 1. Per-IP rate limit: 15 requests/minute
  const ipResult = await checkRateLimit(`studio:ip:${clientIp}`, 15, 60);
  if (!ipResult.success) {
    throw new Error('Too many generation requests from your network. Please wait a minute before trying again.');
  }

  // 2. Per-User rate limit: 10 requests/minute
  const userResult = await checkRateLimit(`studio:user:${userId}`, 10, 60);
  if (!userResult.success) {
    throw new Error('You are generating content too quickly. Please pause for a moment before generating again.');
  }
}

/**
 * 1. AI Idea Generation Action (Pro Tier)
 */
export async function generateIdeasAction(
  rawInput: unknown
): Promise<StudioActionResult<IdeaOutput>> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  try {
    // 1. Rate limits check (per-IP & per-User)
    await assertStudioRateLimits(user.id);

    // 2. Input validation
    const input = ideaInputSchema.parse(rawInput);

    // 3. Check & consume quota
    const quota = await checkAndConsumeStudioQuota(user.id, 'ideas');

    // 4. Generate ideas via Gemini
    const data = await generateContentIdeas(input, user.id);

    return { success: true, data, quotaRemaining: quota.remaining };
  } catch (err) {
    if (err instanceof StudioAccessError) {
      return { success: false, error: err.message };
    }
    if (err instanceof StudioQuotaExceededError) {
      return { success: false, error: err.message, quotaRemaining: 0 };
    }
    if (err instanceof ContentSafetyError || err instanceof AiServiceError) {
      return { success: false, error: err.message };
    }
    return createSafeActionError('generateIdeasAction', err, 'Unable to generate content ideas. Please try again.');
  }
}

/**
 * 2. AI Caption Generation Action (Basic & Pro Tier)
 */
export async function generateCaptionsAction(
  rawInput: unknown
): Promise<StudioActionResult<CaptionOutput>> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  try {
    // 1. Rate limits check (per-IP & per-User)
    await assertStudioRateLimits(user.id);

    // 2. Input validation
    const input = captionInputSchema.parse(rawInput);

    // 3. Check & consume quota
    const quota = await checkAndConsumeStudioQuota(user.id, 'captions');

    // 4. Generate captions via Gemini
    const data = await generateCaptions(input, user.id);

    return { success: true, data, quotaRemaining: quota.remaining };
  } catch (err) {
    if (err instanceof StudioAccessError) {
      return { success: false, error: err.message };
    }
    if (err instanceof StudioQuotaExceededError) {
      return { success: false, error: err.message, quotaRemaining: 0 };
    }
    if (err instanceof ContentSafetyError || err instanceof AiServiceError) {
      return { success: false, error: err.message };
    }
    return createSafeActionError('generateCaptionsAction', err, 'Unable to generate captions. Please try again.');
  }
}

/**
 * 3. AI Hashtag Generation Action (Basic & Pro Tier)
 */
export async function generateHashtagsAction(
  rawInput: unknown
): Promise<StudioActionResult<HashtagOutput>> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  try {
    // 1. Rate limits check (per-IP & per-User)
    await assertStudioRateLimits(user.id);

    // 2. Input validation
    const input = hashtagInputSchema.parse(rawInput);

    // 3. Check & consume quota
    const quota = await checkAndConsumeStudioQuota(user.id, 'hashtags');

    // 4. Generate hashtags via Gemini
    const data = await generateHashtags(input, user.id);

    return { success: true, data, quotaRemaining: quota.remaining };
  } catch (err) {
    if (err instanceof StudioAccessError) {
      return { success: false, error: err.message };
    }
    if (err instanceof StudioQuotaExceededError) {
      return { success: false, error: err.message, quotaRemaining: 0 };
    }
    if (err instanceof ContentSafetyError || err instanceof AiServiceError) {
      return { success: false, error: err.message };
    }
    return createSafeActionError('generateHashtagsAction', err, 'Unable to generate hashtags. Please try again.');
  }
}

const saveStudioItemSchema = z
  .object({
    type: z.enum(['hook', 'idea', 'caption', 'hashtag']),
    title: z.string().trim().min(1).max(150).optional().default('Saved Item'),
    content: z
      .record(z.string(), z.unknown())
      .refine((obj) => JSON.stringify(obj).length <= 16_384, {
        message: 'Saved content payload exceeds maximum allowed size.',
      }),
    folderId: z.string().trim().uuid('Invalid folder ID.').nullable().optional(),
  })
  .strict();

const studioEntityIdSchema = z.string().trim().uuid('Invalid identifier.');
const studioFolderNameSchema = z
  .string()
  .trim()
  .min(1, 'Folder name is required.')
  .max(40, 'Folder name cannot exceed 40 characters.');

/**
 * 4. Save Content Item (Hook, Idea, Caption, Hashtag)
 */
export async function saveStudioItemAction(params: {
  type: 'hook' | 'idea' | 'caption' | 'hashtag';
  title: string;
  content: Record<string, unknown>;
  folderId?: string | null;
}): Promise<StudioActionResult<{ id: string }>> {
  await assertNotViewAsReadOnly();
  const parsed = saveStudioItemSchema.safeParse(params);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid studio item input.',
    };
  }
  const validParams = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  try {
    await assertCanSaveStudioItem(user.id);

    if (validParams.folderId) {
      const { data: ownedFolder } = await supabase
        .from('studio_folders')
        .select('id')
        .eq('id', validParams.folderId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (!ownedFolder) {
        return { success: false, error: 'Selected folder was not found.' };
      }
    }

    const serviceClient = createServiceClient();
    const { data, error } = await serviceClient
      .from('studio_saved_items')
      .insert({
        user_id: user.id,
        type: validParams.type,
        title: validParams.title || `${validParams.type.toUpperCase()} - ${new Date().toLocaleDateString()}`,
        content: validParams.content as unknown as Json,
        folder_id: validParams.folderId || null,
      })
      .select('id')
      .single();

    if (error) {
      return createSafeActionError('saveStudioItemAction', error, 'Unable to save studio item. Please try again.');
    }

    revalidatePath('/studio/saved');
    return { success: true, data: { id: data.id } };
  } catch (err) {
    return createSafeActionError('saveStudioItemAction', err, 'Unable to save studio item. Please try again.');
  }
}

/**
 * 5. Delete Saved Item
 */
export async function deleteStudioItemAction(itemId: string): Promise<StudioActionResult> {
  await assertNotViewAsReadOnly();
  const parsedId = studioEntityIdSchema.safeParse(itemId);
  if (!parsedId.success) {
    return { success: false, error: 'Invalid item ID.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  const { error } = await supabase
    .from('studio_saved_items')
    .delete()
    .eq('id', parsedId.data)
    .eq('user_id', user.id);

  if (error) {
    return createSafeActionError('deleteStudioItemAction', error, 'Unable to delete saved item. Please try again.');
  }

  revalidatePath('/studio/saved');
  return { success: true };
}

/**
 * 6. Create Custom Folder (Pro Tier)
 */
export async function createStudioFolderAction(name: string): Promise<StudioActionResult<{ id: string }>> {
  await assertNotViewAsReadOnly();
  const parsedName = studioFolderNameSchema.safeParse(name);
  if (!parsedName.success) {
    return {
      success: false,
      error: parsedName.error.issues[0]?.message || 'Folder name must be between 1 and 40 characters',
    };
  }
  const cleanName = parsedName.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  try {
    await assertStudioFeatureAccess(user.id, 'folders');

    const { data, error } = await supabase
      .from('studio_folders')
      .insert({
        user_id: user.id,
        name: cleanName,
      })
      .select('id')
      .single();

    if (error) {
      if (error.code === '23505') {
        return { success: false, error: 'A folder with this name already exists' };
      }
      return createSafeActionError('createStudioFolderAction', error, 'Unable to create folder. Please try again.');
    }

    revalidatePath('/studio/saved');
    return { success: true, data: { id: data.id } };
  } catch (err) {
    return createSafeActionError('createStudioFolderAction', err, 'Unable to create folder. Please try again.');
  }
}

/**
 * 7. Delete Folder
 */
export async function deleteStudioFolderAction(folderId: string): Promise<StudioActionResult> {
  await assertNotViewAsReadOnly();
  const parsedId = studioEntityIdSchema.safeParse(folderId);
  if (!parsedId.success) {
    return { success: false, error: 'Invalid folder ID.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  const { error } = await supabase
    .from('studio_folders')
    .delete()
    .eq('id', parsedId.data)
    .eq('user_id', user.id);

  if (error) {
    return createSafeActionError('deleteStudioFolderAction', error, 'Unable to delete folder. Please try again.');
  }

  revalidatePath('/studio/saved');
  return { success: true };
}
