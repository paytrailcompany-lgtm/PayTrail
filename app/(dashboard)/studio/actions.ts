'use server';

import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import type { Json } from '@/lib/types/database';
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

export interface StudioActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  quotaRemaining?: number;
}

/**
 * 1. AI Idea Generation Action (Pro Tier)
 */
export async function generateIdeasAction(
  rawInput: unknown
): Promise<StudioActionResult<IdeaOutput>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  try {
    const input = ideaInputSchema.parse(rawInput);
    // 1. Check & consume quota
    const quota = await checkAndConsumeStudioQuota(user.id, 'ideas');
    // 2. Generate ideas
    const data = await generateContentIdeas(input, user.id);

    return { success: true, data, quotaRemaining: quota.remaining };
  } catch (err) {
    if (err instanceof StudioAccessError) {
      return { success: false, error: err.message };
    }
    if (err instanceof StudioQuotaExceededError) {
      return { success: false, error: err.message, quotaRemaining: 0 };
    }
    if (err instanceof ContentSafetyError) {
      return { success: false, error: err.message };
    }
    const message = err instanceof Error ? err.message : 'Failed to generate ideas';
    return { success: false, error: message };
  }
}

/**
 * 2. AI Caption Generation Action (Basic & Pro Tier)
 */
export async function generateCaptionsAction(
  rawInput: unknown
): Promise<StudioActionResult<CaptionOutput>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  try {
    const input = captionInputSchema.parse(rawInput);
    // 1. Check & consume quota
    const quota = await checkAndConsumeStudioQuota(user.id, 'captions');
    // 2. Generate captions
    const data = await generateCaptions(input, user.id);

    return { success: true, data, quotaRemaining: quota.remaining };
  } catch (err) {
    if (err instanceof StudioAccessError) {
      return { success: false, error: err.message };
    }
    if (err instanceof StudioQuotaExceededError) {
      return { success: false, error: err.message, quotaRemaining: 0 };
    }
    if (err instanceof ContentSafetyError) {
      return { success: false, error: err.message };
    }
    const message = err instanceof Error ? err.message : 'Failed to generate captions';
    return { success: false, error: message };
  }
}

/**
 * 3. AI Hashtag Generation Action (Basic & Pro Tier)
 */
export async function generateHashtagsAction(
  rawInput: unknown
): Promise<StudioActionResult<HashtagOutput>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  try {
    const input = hashtagInputSchema.parse(rawInput);
    // 1. Check & consume quota
    const quota = await checkAndConsumeStudioQuota(user.id, 'hashtags');
    // 2. Generate hashtags
    const data = await generateHashtags(input, user.id);

    return { success: true, data, quotaRemaining: quota.remaining };
  } catch (err) {
    if (err instanceof StudioAccessError) {
      return { success: false, error: err.message };
    }
    if (err instanceof StudioQuotaExceededError) {
      return { success: false, error: err.message, quotaRemaining: 0 };
    }
    if (err instanceof ContentSafetyError) {
      return { success: false, error: err.message };
    }
    const message = err instanceof Error ? err.message : 'Failed to generate hashtags';
    return { success: false, error: message };
  }
}

/**
 * 4. Save Content Item (Hook, Idea, Caption, Hashtag)
 */
export async function saveStudioItemAction(params: {
  type: 'hook' | 'idea' | 'caption' | 'hashtag';
  title: string;
  content: Record<string, unknown>;
  folderId?: string | null;
}): Promise<StudioActionResult<{ id: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  try {
    await assertCanSaveStudioItem(user.id);

    const serviceClient = createServiceClient();
    const { data, error } = await serviceClient
      .from('studio_saved_items')
      .insert({
        user_id: user.id,
        type: params.type,
        title: params.title || `${params.type.toUpperCase()} - ${new Date().toLocaleDateString()}`,
        content: params.content as unknown as Json,
        folder_id: params.folderId || null,
      })
      .select('id')
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath('/studio/saved');
    return { success: true, data: { id: data.id } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to save item' };
  }
}

/**
 * 5. Delete Saved Item
 */
export async function deleteStudioItemAction(itemId: string): Promise<StudioActionResult> {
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
    .eq('id', itemId)
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath('/studio/saved');
  return { success: true };
}

/**
 * 6. Create Custom Folder (Pro Tier)
 */
export async function createStudioFolderAction(name: string): Promise<StudioActionResult<{ id: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  try {
    await assertStudioFeatureAccess(user.id, 'folders');

    const cleanName = name.trim();
    if (!cleanName || cleanName.length > 40) {
      return { success: false, error: 'Folder name must be between 1 and 40 characters' };
    }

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
      return { success: false, error: error.message };
    }

    revalidatePath('/studio/saved');
    return { success: true, data: { id: data.id } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to create folder' };
  }
}

/**
 * 7. Delete Folder
 */
export async function deleteStudioFolderAction(folderId: string): Promise<StudioActionResult> {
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
    .eq('id', folderId)
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath('/studio/saved');
  return { success: true };
}
