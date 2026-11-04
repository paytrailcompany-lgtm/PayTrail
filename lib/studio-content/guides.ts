export interface StudioGuide {
  slug: string;
  title: string;
  topic: 'hooks' | 'retention' | 'formats' | 'consistency' | 'repurposing' | 'brand_deals' | 'analytics';
  summary: string;
  body: string;
  readTimeMins: number;
  tierRequired: 'free' | 'basic' | 'pro';
  sortOrder: number;
}

export const VIRAL_GUIDES: StudioGuide[] = [
  {
    slug: 'the-first-3-seconds',
    title: 'The First 3 Seconds: Anatomy of a Scroll-Stopping Hook',
    topic: 'hooks',
    summary: 'How to craft opening frames that prevent thumbs from flicking past your Reels and Shorts.',
    readTimeMins: 4,
    tierRequired: 'free', // 1 sample preview for Free tier
    sortOrder: 1,
    body: `### The Battle for the First 3 Seconds

On Instagram Reels and YouTube Shorts, algorithmic retention is decided almost entirely before second 4. If your viewer doesn't identify **who this is for** and **why they should care** within 90 frames, they swipe away—and the algorithm penalizes your distribution.

#### 1. The Three Elements of an Effective Hook
Every high-performing opening combines three distinct sensory inputs:
- **Visual Pattern Interrupt**: Movement toward the lens, showing the unexpected result first, or changing camera angle instantly on second 1. Never start with a static talking head or "Hey guys!".
- **Text Overlay (Sticky Headline)**: Over 60% of viewers scroll in silent environments (metro, office, late night). Your on-screen text must summarize the stakes in 7 words or less.
- **Auditory Value Proposition**: The spoken hook must drop the viewer directly into the conflict: *"90% of Indian freelancers are losing ₹25,000 every quarter to this one invoice mistake."*

#### 2. The 5 Core Hook Archetypes
1. **The Negative Angle (Loss Aversion)**: Humans are twice as motivated to avoid loss as to seek gain.
   - *Example*: *"Stop sending UPI QR codes directly in WhatsApp messages—here is why."*
2. **The Open Curiosity Loop**: Reveal an intriguing end state without showing the mechanism until the payoff.
   - *Example*: *"This single ₹0 Chrome extension saved me 14 hours of client research this week."*
3. **The Contrarian Reality Check**: Respectfully contradict standard advice.
   - *Example*: *"Posting twice every day is actually killing your reach in 2026."*
4. **The Specific Number Hook**: Odd, precise figures outperform round estimates.
   - *Example*: *"The exact 4-line email that recovered ₹74,500 from a delayed brand payment."*
5. **The Visual Demonstration (In Media Res)**: Show the action mid-stride.
   - *Example*: Camera pans onto a spreadsheet or dashboard while the voiceover starts mid-sentence: *"Look at this number right here..."*

#### 3. Execution Checklist Before Exporting
- [ ] Did you cut the opening breath and throat clearing? (Start on the exact first syllable)
- [ ] Is your subtitle positioned in the safe zone (away from bottom comments & right icons)?
- [ ] Can a viewer understand the premise with audio completely muted?
- [ ] Does the hook deliver on a genuine promise without resorting to misleading clickbait?`,
  },
  {
    slug: 'pacing-and-retention-engineering',
    title: 'Pacing & Retention: Keeping Viewers Glued Till the Final Second',
    topic: 'retention',
    summary: 'Tactical editing, pattern interrupts, and structural rhythm to beat viewer drop-off curves.',
    readTimeMins: 5,
    tierRequired: 'basic',
    sortOrder: 2,
    body: `### Why Good Ideas Die at Second 15

Most creators obsess over hooks but ignore the 15-second cliff—the exact point where viewer drop-off spikes. Pacing is not speaking at 2x speed; pacing is managing the audience's dopamine rhythm.

#### 1. The 4-Second Micro-Reset Rule
In short-form vertical video, the viewer's brain acclimates to any visual framing within 3.5 to 4 seconds. To sustain active attention:
- **Focal Length Shifts**: Jump from medium shot to punch-in close-up on key phrases.
- **B-Roll & Overlays**: Introduce screen recordings, interface callouts, or contextual screenshots every 4 to 6 seconds.
- **Sound Design Anchors**: Subtle whooshes, keyboard clicks, or paper rustles on text transitions signal that new information is arriving.

#### 2. Cutting Dead Air (The Breath-Check Audit)
In audio timelines, unvoiced pauses longer than 250 milliseconds register as sluggishness to mobile viewers.
- Use Ripple Delete aggressively on silence gaps.
- Crossfade background music ducking by 12dB under speech so speech pops without fighting ambient sound.

#### 3. Pacing Archetypes for Indian Creators
- **The Rapid Breakdown (Tech / Finance)**: 140–160 words per minute, punchy kinetic typography, zero filler words (*"basically"*, *"actually"*, *"matlab"*).
- **The Story Arc (Lifestyle / Career)**: Moderate 120–135 WPM, allowing pause only when emotionally landing a surprising fact or vulnerability.`,
  },
  {
    slug: 'the-3-act-short-format',
    title: 'The 3-Act Structure for 45-Second Reels & Shorts',
    topic: 'formats',
    summary: 'Adapting classic cinematic storytelling into a compact, repeatable short-form blueprint.',
    readTimeMins: 4,
    tierRequired: 'basic',
    sortOrder: 3,
    body: `### Micro-Storytelling for High-Yield Reach

A short-form video is not a compressed long-form video—it is an independent story unit with three distinct beats that must fire inside 45 seconds.

#### Act I: The Setup (0:00 – 0:08)
- **Establish the Problem**: Ground the issue in a relatable, high-friction situation Indian creators or professionals encounter daily.
- **Set the Stakes**: Answer *"Why does this matter right now?"*
- *Example*: *"Closing brand deals on WhatsApp feels easy until payment day arrives and the agency ghosting begins."*

#### Act II: The Conflict & Resolution (0:09 – 0:34)
- **The Common Flaw**: Highlight why the intuitive solution fails (*"Sending 10 polite reminder messages makes you look desperate"*).
- **The Structural Shift**: Present your tested framework or actionable step-by-step workflow.
- **Keep it to 3 Steps Maximum**: Never overload a 45-second video with 7 tips. Three clearly executed steps beat seven rushed bullet points every time.

#### Act III: The Payoff & Actionable Loop (0:35 – 0:45)
- **The Direct Takeaway**: Summarize the primary benefit in one sentence.
- **The Seamless Loop**: Connect the final line back to the opening hook phrase so repeat viewings happen automatically when the video restarts.
- **The Clear Call-to-Action**: Ask for one single action: either bookmark save (*"Save this for your next contract"*) or comment (*"Drop 'DEAL' for the template"*).`,
  },
  {
    slug: 'hinglish-and-cultural-relatability',
    title: 'The Hinglish Advantage: Balancing English & Hindi for Organic Connection',
    topic: 'formats',
    summary: 'How leading Indian creators blend vernacular expressions with professional English to unlock Tier 1 and Tier 2 scale.',
    readTimeMins: 4,
    tierRequired: 'basic',
    sortOrder: 4,
    body: `### The Vernacular Reality of the Indian Internet

Strictly academic English limits your audience to a narrow urban pocket, while pure formal Hindi often lacks the concise modern tech and business lexicon. The most scalable Indian creators operate in **Conversational Hinglish**—natural, culturally resonant, and highly authentic.

#### 1. The Anchor-and-Pivot Technique
- **The Anchor (English)**: Keep core terms, metrics, and tools in English (*"ROI"*, *"Deliverables"*, *"Advance Payment"*, *"Workflow"*).
- **The Pivot (Hindi / Vernacular)**: Deliver emotional transitions, humor, and relatable commentary in conversational colloquial Hindi (*"Yeh mistake har beginner creator karta hai"*, *"Agency wale kabhi batate nahi"*).

#### 2. Rules for Subtitling Hinglish Content
- **Latin Script for Universal Ease**: Write subtitles in Romanized Hinglish rather than Devanagari script for maximum cross-regional readability (especially for South Indian audiences who understand spoken Hindi syntax).
- **Clean Spelling Consistency**: Standardize common words: use *"nahi"* instead of *"ni"*, *"karna"* instead of *"krna"*. Professional typography builds creator authority.`,
  },
  {
    slug: 'carousel-architecture-that-drives-saves',
    title: 'Carousel Architecture: Crafting 10-Slide Decks That Drive Bookmark Saves',
    topic: 'formats',
    summary: 'Instagram saves are the strongest ranking signal. Here is how to architect carousels people reference for months.',
    readTimeMins: 5,
    tierRequired: 'basic',
    sortOrder: 5,
    body: `### Saves Are the New Likes

In modern social algorithms, a **Save** or **Share** carries roughly 5x the algorithmic weight of a passive Like. Carousels are the primary vehicle for high-density reference content.

#### 1. The 10-Slide Blueprint
- **Slide 1 (The Billboard Cover)**: 80% whitespace, bold high-contrast headline, one clear visual cue, and an explicit promise of what's inside.
- **Slide 2 (The Diagnostic)**: Describe the painful status quo so the reader thinks *"This was written specifically for me"*.
- **Slides 3–7 (The Core Framework)**: One single actionable insight per slide. Max 35 words per slide. Avoid walls of text.
- **Slide 8 (The Checklist / Summary)**: A unified visual overview compiling slides 3–7 into a single screenshot-worthy asset.
- **Slide 9 (The Common Pitfall)**: The #1 mistake to avoid when applying this framework.
- **Slide 10 (The Action Prompt)**: *"Tap the bookmark icon to save this for when you sign your next brand deal."*

#### 2. Visual Hierarchy Rules
- Maintain high contrast: Dark text on light background or pure black (#0A0A0A) with vibrant accent (#FF5A1F).
- Never place critical text near the slide edges where Instagram's pagination dots or crop margins clip content.`,
  },
  {
    slug: 'the-repurposing-flywheel',
    title: 'The Repurposing Flywheel: Turning 1 Long-Form Video into 6 Content Assets',
    topic: 'repurposing',
    summary: 'Work smarter: how to systematically extract Reels, carousels, threads, and newsletters from one core idea.',
    readTimeMins: 5,
    tierRequired: 'basic',
    sortOrder: 6,
    body: `### Stop Reinventing the Wheel Daily

Burnout happens when creators believe every post must begin with a blank page. High-output creators think in **Content Seed Pods**—one high-conviction core thesis adapted across multiple distribution channels.

#### 1. The Content Seed Methodology
Start with one in-depth 8-minute YouTube video or comprehensive client case study. From this single asset, extract:
1. **The Tactical Clip (Reel / Short #1)**: The single most surprising, counter-intuitive insight (30–45s).
2. **The Step-by-Step Breakdown (Carousel)**: The framework documented as an 8-slide visual carousel.
3. **The Quick Checklist (X Thread / LinkedIn Post)**: Bullet-point takeaways highlighting common pitfalls.
4. **The Personal Story Clip (Reel / Short #2)**: A personal mistake or client anecdote from the journey.
5. **The Template / Swipe File (Resource Post)**: The actual checklist or Notion template offered as a download.

#### 2. Stagger Your Distribution
Do not drop all formats on the same Tuesday morning. Stagger delivery across 10 days so your audience absorbs the thesis from different vantage points without feeling spammed.`,
  },
  {
    slug: 'the-30-day-consistency-system',
    title: 'The 30-Day Batching System: Film 12 Videos in a Single Weekend',
    topic: 'consistency',
    summary: 'The operational production system used by full-time creators to prevent burnout and stay consistently active.',
    readTimeMins: 5,
    tierRequired: 'basic',
    sortOrder: 7,
    body: `### Consistency is an Operational Problem, Not a Motivation Problem

Relying on daily inspiration is a guarantee of failure. The only way full-time creators publish 3 to 5 times weekly while managing client work is through strict **Separation of Modes**.

#### The 4 Production Modes
1. **Idea Logging Mode (Always On)**: Whenever an observation, client friction, or question pops up, log it into your Viral Studio ideas folder. Never try to brainstorm and write in the same sitting.
2. **Scripting Mode (Friday Evening, 2 Hours)**: Sit down with 12 approved topics. Write only hooks and bullet outlines. Do not touch your camera.
3. **Filming Mode (Saturday Morning, 3 Hours)**: Set up lighting once. Wear 3 different shirts/jackets. Film all 12 clips back-to-back in batch.
4. **Post-Production & Scheduling (Sunday Afternoon, 3 Hours)**: Edit in rhythm, add kinetic captions, export, and schedule across the entire month.`,
  },
  {
    slug: 'seamless-brand-sponsor-integration',
    title: 'Seamless Brand Integrations: Weaving Sponsors into Organic Reels',
    topic: 'brand_deals',
    summary: 'How to fulfill agency commercial deliverables without alienating your audience or cratering watch time.',
    readTimeMins: 6,
    tierRequired: 'pro', // Pro exclusive playbook
    sortOrder: 8,
    body: `### The Creator-Sponsor Dilemma

When a sponsor segment feels like an abrupt commercial break, viewers swipe away inside 2 seconds, destroying the video's retention curve and disappointing both creator and brand.

#### 1. The Contextual Bridge Technique
Never say: *"And now a word from our sponsor..."*
Instead, position the brand as the natural catalyst that resolves the exact problem introduced in Act I:
- **Hook & Problem (0:00 – 0:15)**: Highlight an urgent friction (*"Tracking 6 milestone invoices across WhatsApp and bank apps is an operational nightmare"*).
- **The Native Bridge (0:16 – 0:28)**: *"This is why I switched our entire studio setup to PayTrail—look at how dynamic UPI QR codes automate the entire collection follow-up."*
- **The Value Payoff (0:29 – 0:45)**: Return immediately to creator advice (*"Whether you use PayTrail or a spreadsheet, here is the golden rule for Section 194J TDS deductions..."*

#### 2. Negotiating Deliverable Freedom
Educate brand marketing reps that high retention directly increases their return on investment. Insist on natural talking points rather than wooden corporate scripts that trigger viewer banner-blindness.`,
  },
  {
    slug: 'creator-analytics-and-drop-off-audits',
    title: 'Deconstructing Analytics: Retention Graphs, Save Ratios & Algorithmic Signals',
    topic: 'analytics',
    summary: 'A quantitative guide to diagnosing why videos underperformed and identifying your breakout patterns.',
    readTimeMins: 6,
    tierRequired: 'pro', // Pro exclusive playbook
    sortOrder: 9,
    body: `### Beyond Vanity Metrics

Likes and comment emojis tell you almost nothing about whether your content achieved algorithmic product-market fit. To engineer repeatable reach, audit three core ratios:

#### 1. The 3-Second Retention Baseline
- **Under 50%**: Your visual hook or initial premise failed to establish relevance. Overhaul your opening framing and text overlays.
- **50% – 65%**: Healthy baseline.
- **Over 70%**: Outlier hook. Replicate this exact hook archetype across different topics.

#### 2. The Save-to-Reach Ratio (S/R)
$$\\text{Save-to-Reach Ratio} = \\frac{\\text{Total Saves}}{\\text{Total Accounts Reached}} \\times 100$$
- **Under 1.5%**: Entertainment content with low reference utility.
- **2.5% – 4%**: Solid educational post.
- **Over 5%**: Golden asset. This post will continue gathering organic search traffic for weeks.

#### 3. Diagnosing Drop-Off Cliffs
Open your retention graph in Instagram Professional Dashboard or YouTube Studio. Locate sharp downward steps. Did you ramble? Did a transition take too long? Mark the timestamp and eliminate that pattern in future edits.`,
  },
  {
    slug: 'the-contrarian-authority-playbook',
    title: 'The Contrarian Playbook: Respectfully Challenging Industry Consensus',
    topic: 'hooks',
    summary: 'How to take defensible, nuanced counter-positions that trigger active comment sections and establish authority.',
    readTimeMins: 5,
    tierRequired: 'pro', // Pro exclusive playbook
    sortOrder: 10,
    body: `### The Power of Measured Disagreement

Echoing conventional wisdom keeps you safe, but it makes you invisible. The most memorable creators in any niche are those who challenge default assumptions with evidence, tact, and experience.

#### 1. The Difference Between Hot Takes and Real Authority
- **Cheap Hot Take**: *"Email marketing is completely dead."* (Easily disproven, damages credibility, generates eye-rolls).
- **Constructive Contrarian**: *"Why building your personal brand exclusively on Instagram is a financial vulnerability for Indian creators."* (Defensible, thought-provoking, invites high-value comments).

#### 2. The Respectful Debate Framework
1. **Acknowledge the Consensus**: *"Most agency experts tell you to charge per follower count."*
2. **Reveal the Flaw**: *"Here is why that formula fails full-time creators when deliverables include custom usage rights."*
3. **Provide the Better Alternative**: Show your value-based pricing rubric with real numbers.
4. **Invite Nuanced Discussion**: *"What is your minimum contract floor for Reels? Let's discuss in the comments."*`,
  },
];
