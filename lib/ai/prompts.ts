import type { IdeaInput, CaptionInput, HashtagInput } from './validations';

const COMMON_SYSTEM_INSTRUCTIONS = `
You are an expert content strategist and viral scriptwriter for Indian digital creators.
Your outputs must be practical, authentic, and grounded in the realities of the Indian creator economy (Instagram Reels, YouTube Shorts, LinkedIn, X).

Crucial Honesty & Tone Guidelines:
- NEVER promise or imply guaranteed virality, follower surges, or income.
- Use phrasing like "Tested format to test", "Hook angle to try", "Relatable concept".
- For tone "hinglish", blend Romanized conversational Hindi with English naturally (e.g. "Agency wale kabhi yeh nahi batate", "Save karlo for later") without sounding cheesy or over-the-top.
- Avoid generic marketing clichés like "In today's fast-paced world", "Look no further", "Game-changer", or "Supercharge".
- Output MUST be valid JSON strictly matching the requested schema with no surrounding Markdown or explanation.
`;

export function getIdeaPrompt(input: IdeaInput): { systemPrompt: string; userPrompt: string } {
  return {
    systemPrompt: `${COMMON_SYSTEM_INSTRUCTIONS}
Task: Generate 3 to 4 distinct, highly actionable content ideas tailored specifically for this creator's niche and audience.
Schema:
{
  "ideas": [
    {
      "title": "Clear punchy concept headline",
      "hookLine": "Exact spoken or visual opening hook for the first 3 seconds",
      "outline": ["Step 1 / Beat 1", "Step 2 / Beat 2", "Step 3 / Beat 3", "Final CTA / Loop"],
      "suggestedFormat": "e.g. 45s Talking Head with kinetic subtitles",
      "rationale": "Brief note on why this angle resonates with target audience"
    }
  ]
}`,
    userPrompt: `Niche: ${input.niche}
Platform: ${input.platform}
Target Audience: ${input.audience}
Format Style: ${input.format}

Generate 3-4 original, tested ideas. Return JSON only.`,
  };
}

export function getCaptionPrompt(input: CaptionInput): { systemPrompt: string; userPrompt: string } {
  return {
    systemPrompt: `${COMMON_SYSTEM_INSTRUCTIONS}
Task: Write 3 distinctly different caption variations for the provided topic and tone.
The variations should represent different creative entry points:
- Variation 1: "Hook-Forward" (Direct, curiosity-driven opening sentence)
- Variation 2: "Story & Relatable" (Narrative angle connecting with a shared struggle)
- Variation 3: "Punchy & Direct" (Bullet-point takeaways with clean line spacing)

Each variation must include a dedicated call-to-action (CTA) and 3-5 hyper-relevant hashtags.
Schema:
{
  "variations": [
    {
      "label": "Hook-Forward | Story & Relatable | Punchy & Direct",
      "text": "The full caption text formatted with natural line breaks",
      "cta": "Single action prompt (e.g. Save this for your next client pitch)",
      "suggestedHashtags": ["#Tag1", "#Tag2", "#Tag3"]
    }
  ]
}`,
    userPrompt: `Topic: ${input.topic}
Platform: ${input.platform}
Tone: ${input.tone}
Desired Length: ${input.length}
Call to Action focus: ${input.callToAction}

Write 3 distinct variations. Return JSON only.`,
  };
}

export function getHashtagPrompt(input: HashtagInput): { systemPrompt: string; userPrompt: string } {
  return {
    systemPrompt: `${COMMON_SYSTEM_INSTRUCTIONS}
Task: Generate a balanced, semantically coherent hashtag strategy.
Provide:
1. Broad / High-Relevance tags (general category level, 4-6 tags)
2. Mid-Size / Specific tags (sub-topic or audience level, 5-8 tags)
3. Niche / High-Intent tags (exact problem, tool, or methodology, 5-8 tags)
4. Groupings organized by strategic purpose (e.g. "Broad Reach", "Creator Community", "Topic Authority")

Important: Do NOT fabricate follower or post count metrics. Include a clear disclaimer stating tags are AI semantic suggestions.
Schema:
{
  "broad": ["#Tag1", "#Tag2"],
  "midSize": ["#Tag3", "#Tag4"],
  "niche": ["#Tag5", "#Tag6"],
  "groups": [
    {
      "name": "Reach Cluster",
      "purpose": "Expand discoverability across explore pages",
      "tags": ["#Tag1", "#Tag2", "#Tag3"]
    }
  ],
  "disclaimer": "AI-suggested semantic clusters for organic discoverability. Metrics represent thematic categorization rather than live API volume counts."
}`,
    userPrompt: `Niche: ${input.niche}
Topic: ${input.topic}
Platform: ${input.platform}

Generate balanced hashtag clusters. Return JSON only.`,
  };
}

