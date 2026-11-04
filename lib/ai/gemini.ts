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

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

// In-memory 60s response cache to prevent accidental double-clicks and waste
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
 * Invokes Gemini API with retries, timeout, and structured JSON parsing
 */
async function callGemini(
  systemPrompt: string,
  userPrompt: string
): Promise<{ text: string; promptTokens: number; completionTokens: number }> {
  if (!GEMINI_API_KEY || GEMINI_API_KEY.includes('placeholder')) {
    logger.warn('GEMINI_API_KEY is not configured. Utilizing studio simulated generation.');
    return {
      text: '',
      promptTokens: 0,
      completionTokens: 0,
    };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000); // 18s timeout

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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

      return { text, promptTokens, completionTokens };
    } catch (err) {
      clearTimeout(timeout);
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt === 1) {
        await new Promise((res) => setTimeout(res, 1000)); // 1s backoff before retry
      }
    }
  }

  throw lastError || new Error('Failed to generate AI response from Gemini.');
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
    // Estimated cost: ~₹0.01 per 1k input tokens, ~₹0.03 per 1k output tokens on Flash
    const costInr = (params.promptTokens * 0.00001 + params.completionTokens * 0.00003);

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

  if (geminiResult.text) {
    try {
      const parsed = JSON.parse(geminiResult.text);
      output = ideaOutputSchema.parse(parsed);
    } catch {
      output = generateFallbackIdeas(input);
    }
  } else {
    output = generateFallbackIdeas(input);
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

  if (geminiResult.text) {
    try {
      const parsed = JSON.parse(geminiResult.text);
      output = captionOutputSchema.parse(parsed);
    } catch {
      output = generateFallbackCaptions(input);
    }
  } else {
    output = generateFallbackCaptions(input);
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
  input.niche = sanitizeAndValidatePromptInput(input.niche);
  input.topic = sanitizeAndValidatePromptInput(input.topic);

  const cacheKey = `hashtags:${userId}:${input.niche}:${input.topic}`;
  const cached = getCached<HashtagOutput>(cacheKey);
  if (cached) return cached;

  const { systemPrompt, userPrompt } = getHashtagPrompt(input);
  const geminiResult = await callGemini(systemPrompt, userPrompt);

  let output: HashtagOutput;

  if (geminiResult.text) {
    try {
      const parsed = JSON.parse(geminiResult.text);
      output = hashtagOutputSchema.parse(parsed);
    } catch {
      output = generateFallbackHashtags(input);
    }
  } else {
    output = generateFallbackHashtags(input);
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

// -----------------------------------------------------------------------------
// Studio Fallbacks (Guarantees zero downtime even during API latency or missing key)
// -----------------------------------------------------------------------------

function generateFallbackIdeas(input: IdeaInput): IdeaOutput {
  const cleanNiche = input.niche.toLowerCase();
  return {
    ideas: [
      {
        title: `The 3 Costly Mistakes Beginners Make in ${input.niche}`,
        hookLine: `If you are starting out in ${input.niche}, stop doing these 3 things immediately.`,
        outline: [
          'Highlight the common intuition that actually backfires',
          'Break down the exact alternative method with a simple visual',
          'Show the outcome difference in numbers or time saved',
          'Ask viewers which mistake they are guilty of in the comments',
        ],
        suggestedFormat: '45-second fast-paced Reel with screen recording b-roll',
        rationale: 'Pain-point driven content drives high comment debate and bookmark saves.',
      },
      {
        title: `How I Cut 5 Hours of Weekly Friction in ${input.niche}`,
        hookLine: `This simple workflow change completely fixed my biggest bottleneck this month.`,
        outline: [
          'Show the chaotic before status quo on screen',
          'Introduce the lightweight tool or template setup',
          'Demonstrate the exact 2-minute daily habit',
          'CTA: Save this for your weekend workflow audit',
        ],
        suggestedFormat: 'Step-by-step carousel or talking head breakdown',
        rationale: 'Operational efficiency posts have the highest save-to-reach ratio.',
      },
      {
        title: `Why Conventional Advice About ${input.niche} is Outdated in 2026`,
        hookLine: `Almost every expert tells you to [Default Strategy]. Here is why that advice is broken.`,
        outline: [
          'Respectfully acknowledge why the old advice made sense in 2022',
          'Present 2 structural shifts in the industry that changed the game',
          'Give the modern play that forward-thinking creators are using',
          'Encourage respectful disagreement in the comments',
        ],
        suggestedFormat: 'Punchy talking-head with pattern interrupts',
        rationale: 'Contrarian authority pieces spark high engagement and algorithmic reach.',
      },
    ],
  };
}

function generateFallbackCaptions(input: CaptionInput): CaptionOutput {
  const isHinglish = input.tone === 'hinglish';
  const cta = input.callToAction || 'Save this post for later';

  return {
    variations: [
      {
        label: 'Hook-Forward',
        text: isHinglish
          ? `Yeh ek mistake har creator karta hai jab ${input.topic} ki baat aati hai.\n\nSach yeh hai ki 90% log initial strategy pe give up kar dete hain because results time lete hain.\n\nAgar aap bhi same struggle face kar rahe ho, toh yeh 3 checkpoints follow karo aur apni consistency maintain rakho.`
          : `Most people overcomplicate ${input.topic}.\n\nThe truth is, you don't need 10 different tools or a 40-page strategy to see meaningful traction.\n\nFocus on this one core framework and audit your consistency before chasing the next shiny tactic.`,
        cta: `👉 ${cta}`,
        suggestedHashtags: ['#CreatorEconomy', '#GrowthStrategy', '#ContentPlaybook'],
      },
      {
        label: 'Story & Relatable',
        text: isHinglish
          ? `Jab maine pehli baar ${input.topic} pe kaam shuru kiya tha, toh sab kuch confusing lag raha tha.\n\nAgency briefs, payment follow-ups, aur algorithm changes—ek point pe laga ki solo manage karna impossible hai.\n\nLekin jab maine apna process streamline kiya, everything shifted.`
          : `When I first started tackling ${input.topic}, I made every mistake in the book.\n\nFrom second-guessing my output to letting scope creep drain my energy, it felt like an uphill battle.\n\nHere is the exact mindset shift that helped me regain momentum and produce with confidence.`,
        cta: `📌 ${cta}`,
        suggestedHashtags: ['#CreatorJourney', '#RealTalk', '#IndianCreators'],
      },
      {
        label: 'Punchy & Direct',
        text: isHinglish
          ? `3 golden rules for ${input.topic}:\n\n1. Process over perfectionism.\n2. Client expectations clear rakho.\n3. Har deliverable ka milestone track karo.\n\nSimple. Actionable. Consistent.`
          : `3 non-negotiables for ${input.topic}:\n\n1. Prioritize rhythm over perfectionism.\n2. Set explicit expectations from day one.\n3. Track every deliverable like a business.\n\nExecution beats motivation every single time.`,
        cta: `⚡ ${cta}`,
        suggestedHashtags: ['#Productivity', '#ContentTips', '#CreatorTools'],
      },
    ],
  };
}

function generateFallbackHashtags(input: HashtagInput): HashtagOutput {
  const cleanNiche = input.niche.replace(/[^a-zA-Z0-9]/g, '');
  const cleanTopic = input.topic.replace(/[^a-zA-Z0-9]/g, '');

  return {
    broad: ['#CreatorEconomy', '#IndianCreators', '#ContentCreation', '#DigitalCreator', '#ContentStrategy'],
    midSize: [`#${cleanNiche}Tips`, `#${cleanNiche}India`, `#${cleanTopic}Guide`, '#CreatorHustle', '#ReelsTipsIndia'],
    niche: [`#${cleanNiche}Workflow`, `#${cleanTopic}Strategy`, '#CreatorOperations', '#IndependentCreator', '#B2BCreator'],
    groups: [
      {
        name: 'Broad Reach',
        purpose: 'Cast a wide discoverability net across general explore feeds',
        tags: ['#CreatorEconomy', '#IndianCreators', '#ContentCreation', '#DigitalCreator'],
      },
      {
        name: 'Targeted Community',
        purpose: 'Connect with creators and audiences actively discussing this niche',
        tags: [`#${cleanNiche}Tips`, `#${cleanNiche}India`, `#${cleanTopic}Guide`],
      },
      {
        name: 'High-Intent Niche',
        purpose: 'Index for specific search queries and problem-solving intent',
        tags: [`#${cleanNiche}Workflow`, `#${cleanTopic}Strategy`, '#CreatorOperations'],
      },
    ],
    disclaimer: 'AI-suggested semantic clusters for organic discoverability. Metrics represent thematic categorization rather than live API volume counts.',
  };
}
