import 'server-only';
import { logger } from '@/lib/logger';
import { createServiceClient } from '@/lib/supabase/service';
import {
  ideaInputSchema,
  ideaOutputSchema,
  captionInputSchema,
  captionOutputSchema,
  hashtagInputSchema,
  hashtagOutputSchema,
  type IdeaInput,
  type IdeaOutput,
  type CaptionInput,
  type CaptionOutput,
  type HashtagInput,
  type HashtagOutput,
} from './validations';
import { sanitizeAndValidatePromptInput } from './safety';
import { getIdeaPrompt, getCaptionPrompt, getHashtagPrompt } from './prompts';

export class AiServiceError extends Error {
  public status = 503;
  constructor(message: string = 'AI generation service is temporarily unavailable. Please try again in a few moments.') {
    super(message);
    this.name = 'AiServiceError';
  }
}

function getGeminiConfig(): { apiKey: string | undefined; model: string } {
  return {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
  };
}

// In-memory 60s response cache to prevent accidental double-clicks and redundant calls
interface CachedResponse {
  expiresAt: number;
  data: unknown;
}
const requestCache = new Map<string, CachedResponse>();

function getCached<T>(key: string): T | null {
  const cached = requestCache.get(key);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data as T;
  }
  if (cached) {
    requestCache.delete(key);
  }
  return null;
}

function setCache(key: string, data: unknown, ttlSeconds = 60): void {
  requestCache.set(key, {
    expiresAt: Date.now() + ttlSeconds * 1000,
    data,
  });
}

/**
 * Invokes Gemini API with retries, timeout, and structured JSON parsing.
 * In production, it never generates mock responses and raises AiServiceError on failure.
 */
async function callGemini(
  systemPrompt: string,
  userPrompt: string
): Promise<{ text: string; promptTokens: number; completionTokens: number }> {
  const { apiKey, model } = getGeminiConfig();

  if (!apiKey || apiKey.includes('placeholder')) {
    logger.error('GEMINI_API_KEY is not configured or is a placeholder.');
    throw new AiServiceError('AI generation service is not configured. GEMINI_API_KEY is missing or invalid.');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000); // 18s timeout

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.7,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Gemini API Error (${response.status}): ${errorText.slice(0, 200)}`);
      }

      const json = await response.json();
      const candidate = json.candidates?.[0];
      const text = candidate?.content?.parts?.[0]?.text || '';
      const promptTokens = json.usageMetadata?.promptTokenCount || 100;
      const completionTokens = json.usageMetadata?.candidatesTokenCount || 200;

      if (!text) {
        throw new Error('Gemini API returned an empty completion.');
      }

      return { text, promptTokens, completionTokens };
    } catch (err) {
      clearTimeout(timeout);
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt === 1) {
        await new Promise((res) => setTimeout(res, 1000)); // 1s backoff before retry
      }
    }
  }

  logger.error('Gemini generation attempts exhausted', { error: lastError?.message });
  throw new AiServiceError(lastError?.message || 'Failed to generate AI response from Gemini.');
}

/**
 * Logs token usage to studio_generations table for spending monitoring
 */
async function logStudioGeneration(params: {
  userId: string;
  tool: 'ideas' | 'captions' | 'hashtags';
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  promptTokens: number;
  completionTokens: number;
}): Promise<void> {
  try {
    const supabase = createServiceClient();
    // Estimated cost: ~₹0.01 per 1k input tokens, ~₹0.03 per 1k output tokens on Gemini 2.5 Flash
    const costInr = params.promptTokens * 0.00001 + params.completionTokens * 0.00003;

    await supabase.from('studio_generations').insert({
      user_id: params.userId,
      tool: params.tool,
      input: params.input as unknown as import('@/lib/types/database').Json,
      output: params.output as unknown as import('@/lib/types/database').Json,
      prompt_tokens: params.promptTokens,
      completion_tokens: params.completionTokens,
      estimated_cost_inr: costInr,
    });
  } catch (err) {
    logger.warn('Failed to log studio generation spending metric', err);
  }
}

/**
 * 1. AI Content Idea Generator
 */
export async function generateContentIdeas(
  rawInput: IdeaInput,
  userId: string
): Promise<IdeaOutput> {
  const input = ideaInputSchema.parse(rawInput);
  input.niche = sanitizeAndValidatePromptInput(input.niche);
  input.audience = sanitizeAndValidatePromptInput(input.audience);

  const cacheKey = `ideas:${userId}:${input.niche}:${input.platform}:${input.format}`;
  const cached = getCached<IdeaOutput>(cacheKey);
  if (cached) return cached;

  const { systemPrompt, userPrompt } = getIdeaPrompt(input);
  const geminiResult = await callGemini(systemPrompt, userPrompt);

  let output: IdeaOutput;
  try {
    const parsed = JSON.parse(geminiResult.text);
    output = ideaOutputSchema.parse(parsed);
  } catch (err) {
    logger.error('Failed to parse Gemini idea generation response', err);
    throw new AiServiceError('AI generator produced an unexpected output format. Please try again.');
  }

  setCache(cacheKey, output);
  await logStudioGeneration({
    userId,
    tool: 'ideas',
    input: input as unknown as Record<string, unknown>,
    output: output as unknown as Record<string, unknown>,
    promptTokens: geminiResult.promptTokens,
    completionTokens: geminiResult.completionTokens,
  });

  return output;
}

/**
 * 2. AI Caption Generator
 */
export async function generateCaptions(
  rawInput: CaptionInput,
  userId: string
): Promise<CaptionOutput> {
  const input = captionInputSchema.parse(rawInput);
  input.topic = sanitizeAndValidatePromptInput(input.topic, 300);
  if (input.callToAction) {
    input.callToAction = sanitizeAndValidatePromptInput(input.callToAction, 100);
  }

  const cacheKey = `captions:${userId}:${input.topic}:${input.tone}:${input.length}`;
  const cached = getCached<CaptionOutput>(cacheKey);
  if (cached) return cached;

  const { systemPrompt, userPrompt } = getCaptionPrompt(input);
  const geminiResult = await callGemini(systemPrompt, userPrompt);

  let output: CaptionOutput;
  try {
    const parsed = JSON.parse(geminiResult.text);
    output = captionOutputSchema.parse(parsed);
  } catch (err) {
    logger.error('Failed to parse Gemini caption generation response', err);
    throw new AiServiceError('AI generator produced an unexpected output format. Please try again.');
  }

  setCache(cacheKey, output);
  await logStudioGeneration({
    userId,
    tool: 'captions',
    input: input as unknown as Record<string, unknown>,
    output: output as unknown as Record<string, unknown>,
    promptTokens: geminiResult.promptTokens,
    completionTokens: geminiResult.completionTokens,
  });

  return output;
}

/**
 * 3. AI Hashtag Generator
 */
export async function generateHashtags(
  rawInput: HashtagInput,
  userId: string
): Promise<HashtagOutput> {
  const input = hashtagInputSchema.parse(rawInput);
  input.niche = sanitizeAndValidatePromptInput(input.niche, 60);
  input.topic = sanitizeAndValidatePromptInput(input.topic, 100);

  const cacheKey = `hashtags:${userId}:${input.niche}:${input.topic}:${input.platform}`;
  const cached = getCached<HashtagOutput>(cacheKey);
  if (cached) return cached;

  const { systemPrompt, userPrompt } = getHashtagPrompt(input);
  const geminiResult = await callGemini(systemPrompt, userPrompt);

  let output: HashtagOutput;
  try {
    const parsed = JSON.parse(geminiResult.text);
    output = hashtagOutputSchema.parse(parsed);
  } catch (err) {
    logger.error('Failed to parse Gemini hashtag generation response', err);
    throw new AiServiceError('AI generator produced an unexpected output format. Please try again.');
  }

  setCache(cacheKey, output);
  await logStudioGeneration({
    userId,
    tool: 'hashtags',
    input: input as unknown as Record<string, unknown>,
    output: output as unknown as Record<string, unknown>,
    promptTokens: geminiResult.promptTokens,
    completionTokens: geminiResult.completionTokens,
  });

  return output;
}
