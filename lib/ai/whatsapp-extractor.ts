import 'server-only';
import { logger } from '@/lib/logger';
import { extractedDealDataSchema, type ExtractedDealData } from '@/lib/validations/whatsapp';
import { stripPiiFromAiPrompt } from '@/lib/ai/safety';

export interface ExtractionResult {
  data: ExtractedDealData;
  transcriptSnippet: string;
  source: 'audio' | 'text';
}

const EXTRACTOR_SYSTEM_PROMPT = `
You are a senior financial assistant for Indian content creators, influencers, and digital talent agencies.
Your job is to analyze creator voice notes or text messages sent via WhatsApp and extract deal terms into strict JSON.

Creators speak in English, Hindi, or Hinglish (Hindi written in Roman letters).
Common phrases & patterns:
- Brand names: Nykaa, Mamaearth, Zomato, Swiggy, BoAt, Sugar Cosmetics, Lenskart, Amazon, Puma, etc.
- Amounts: "40 hazar", "40k", "40,000 rupees", "1.5 lakh", "dedh lakh", "50k", "25 thousand". Convert all amounts to pure INR numbers (e.g., 40000, 150000).
- Deliverables: "2 reels", "1 dedicated video", "3 stories", "1 reel + 1 youtube integration".
- Payment terms: "net 30", "payment in 15 days", "one month me aayega", "immediate 50% advance". Convert to paymentTermsDays integer (e.g. 30, 15, 0).
- Due date: If an explicit date is given, convert to YYYY-MM-DD format. Otherwise null.

CRITICAL RULES:
1. NEVER guess or hallucinate missing information.
2. If the brand name is not mentioned or ambiguous, set brandName to null.
3. If the deal amount is not mentioned, set amountRupees to null.
4. If deliverables are not mentioned, set deliverables to null.
5. If payment terms are not mentioned, set paymentTermsDays to null.
6. Set confidence to "high" only if at least brand and amount are clear. If key items are missing, set "medium" or "low".

Output JSON format:
{
  "brandName": string | null,
  "amountRupees": number | null,
  "deliverables": string | null,
  "paymentTermsDays": number | null,
  "dueDate": string | null,
  "confidence": "high" | "medium" | "low",
  "transcriptSnippet": string
}
`.trim();

/**
 * Extracts structured deal fields from text messages or voice note audio buffers.
 */
export async function extractDealFromMessage(params: {
  text?: string;
  audioBuffer?: Buffer;
  mimeType?: string;
}): Promise<ExtractionResult> {
  const { text, audioBuffer, mimeType = 'audio/ogg' } = params;
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  // 1. In Test or Mock Mode (without live Gemini API key)
  if (!apiKey || apiKey.includes('placeholder') || apiKey.startsWith('mock-') || process.env.NODE_ENV === 'test') {
    return parseMockExtraction(text || 'Voice note audio');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  try {
    const contents: Array<{
      role: string;
      parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }>;
    }> = [];

    if (audioBuffer) {
      // Audio voice note (inline base64)
      const base64Audio = audioBuffer.toString('base64');
      contents.push({
        role: 'user',
        parts: [
          { text: 'Please transcribe this creator voice note and extract the brand deal details into JSON:' },
          { inlineData: { mimeType, data: base64Audio } },
        ],
      });
    } else {
      // Text message (strip PII before forwarding to external model)
      const sanitizedText = stripPiiFromAiPrompt(text || '');
      contents.push({
        role: 'user',
        parts: [{ text: sanitizedText }],
      });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: EXTRACTOR_SYSTEM_PROMPT }] },
        contents,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      }),
    });
    clearTimeout(timeout);

    if (!response.ok) {
      const errText = await response.text();
      logger.error('Gemini extraction API failed', { status: response.status, errText });
      return fallbackExtraction(text);
    }

    const json = await response.json();
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      return fallbackExtraction(text);
    }

    const parsed = JSON.parse(rawText);
    const validated = extractedDealDataSchema.safeParse(parsed);

    const transcript =
      parsed.transcriptSnippet ||
      (text ? text.slice(0, 150) : 'Voice note transcribed');

    if (validated.success) {
      return {
        data: validated.data,
        transcriptSnippet: transcript,
        source: audioBuffer ? 'audio' : 'text',
      };
    }

    return fallbackExtraction(text);
  } catch (err) {
    logger.error('Exception during Gemini deal extraction', { err });
    return fallbackExtraction(text);
  }
}

/**
 * Fallback parser when API is unreachable
 */
function fallbackExtraction(text?: string): ExtractionResult {
  return {
    data: {
      brandName: null,
      amountRupees: null,
      deliverables: text ? text.slice(0, 100) : null,
      paymentTermsDays: null,
      dueDate: null,
      confidence: 'low',
    },
    transcriptSnippet: text ? text.slice(0, 150) : 'Voice note (unparsed)',
    source: text ? 'text' : 'audio',
  };
}

/**
 * Mock pattern extractor for automated tests & dev
 */
export function parseMockExtraction(text: string): ExtractionResult {
  const clean = text.toLowerCase();

  let brandName: string | null = null;
  if (clean.includes('nykaa')) brandName = 'Nykaa';
  else if (clean.includes('zomato')) brandName = 'Zomato';
  else if (clean.includes('swiggy')) brandName = 'Swiggy';
  else if (clean.includes('mamaearth')) brandName = 'Mamaearth';
  else if (clean.includes('boat')) brandName = 'boAt';

  let amountRupees: number | null = null;
  const lakhMatch = clean.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lac)/);
  if (lakhMatch) {
    amountRupees = Math.round(parseFloat(lakhMatch[1]) * 100000);
  } else {
    const hazarMatch = clean.match(/(\d+)\s*(?:hazar|thousand|k)/);
    if (hazarMatch) {
      amountRupees = parseInt(hazarMatch[1], 10) * 1000;
    } else {
      const numberMatch = clean.match(/(?:rs\.?|inr|rupees)?\s*(\d{4,7})/);
      if (numberMatch) {
        amountRupees = parseInt(numberMatch[1], 10);
      }
    }
  }

  let deliverables: string | null = null;
  if (clean.includes('reel')) {
    deliverables = clean.includes('two') || clean.includes('2') ? '2 Instagram Reels' : '1 Instagram Reel';
  } else if (clean.includes('video')) {
    deliverables = '1 Dedicated Video';
  } else if (clean.includes('story')) {
    deliverables = '3 Instagram Stories';
  }

  let paymentTermsDays: number | null = null;
  const daysMatch = clean.match(/(?:net|within|in)\s*(\d{1,3})\s*days/);
  if (daysMatch) {
    paymentTermsDays = parseInt(daysMatch[1], 10);
  } else if (clean.includes('net 30') || clean.includes('30 days') || clean.includes('one month')) {
    paymentTermsDays = 30;
  }

  const confidence: 'high' | 'medium' | 'low' =
    brandName && amountRupees ? 'high' : brandName || amountRupees ? 'medium' : 'low';

  return {
    data: {
      brandName,
      amountRupees,
      deliverables,
      paymentTermsDays,
      dueDate: null,
      confidence,
    },
    transcriptSnippet: text.slice(0, 150),
    source: 'text',
  };
}
