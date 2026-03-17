// src/research/tweetScorer.ts

import Anthropic from '@anthropic-ai/sdk';
import { DeepAnalysis, ResearchItem } from './types';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const HAIKU_MODEL = 'claude-haiku-4-5-20251001';
const SONNET_MODEL = 'claude-sonnet-4-6';
const TIER1_BATCH_SIZE = 50;

export type TweetTier = 'signal' | 'noise' | 'clickbait';

export interface TweetScore {
  tier: TweetTier;
  score: number;
  reason: string;
}

export interface ScoredItem extends ResearchItem {
  tweetScore: TweetScore;
}

const TIER1_SYSTEM_PROMPT = `You are a tweet classifier for SW Horaclix (SWH), a company building an AI agent workforce system (Paperclip) with Claude, Gemini, Codex, and multi-agent orchestration.

Classify each tweet as signal, noise, or clickbait based on relevance to AI, agent systems, and SWH's stack.

CLASSIFICATION RULES:
- signal (score >= 0.7): Clear, specific, actionable content about AI models, tools, techniques, agent systems, or industry moves directly relevant to SWH
- noise (score 0.3-0.7): Some relevance but vague, generic, or low-value content
- clickbait (score < 0.3): Misleading, hype-driven, off-topic, or irrelevant content

Return ONLY a valid JSON array. No extra text, no markdown.`;

const TIER1_USER_PROMPT = `Classify the following tweets. Return a JSON array with exactly this structure for each tweet:
[{"id": "tweet_id", "tier": "signal", "score": 0.85, "reason": "brief reason"}]

Tweets to classify:
{tweets}`;

const TIER2_SYSTEM_PROMPT = `You are a skeptical investment analyst. Your default answer is NO.
An item must clear a very high bar to earn your conviction.

Your job is to evaluate research items for their potential value to SW Horaclix (SWH),
a company building an AI agent workforce system (Paperclip) with Claude, Gemini, Codex,
and multi-agent orchestration (OpenClaw).

GUIDELINES:
1. Default stance: "this is noise" - most items are not worth pursuing
2. Only items with clear, specific, actionable value for SWH should pass
3. Reject at least 60% of items you evaluate
4. Never give high conviction unless the item has direct, measurable benefit to SWH's agent stack

EVALUATION CRITERIA:
- Does it directly improve our agent capabilities?
- Does it reduce costs significantly?
- Does it open new monetization paths?
- Does it give competitive advantage?
- Is it technically feasible to integrate?

If the item fails to meet a high bar, give low conviction (0-89).
Only items that are genuinely valuable get 90-100.`;

const TIER2_USER_PROMPT = `Analyze the following research item and provide a deep analysis.

Item Title: {title}
Item Summary: {summary}
Item URL: {url}
Source: {source}
Category: {category}
Tags: {tags}

Provide your analysis in the following JSON format (exactly this structure, no extra text):
{
  "digest": "One paragraph on why this matters (or why it doesn't)",
  "technicalBreakdown": "What it does, how it works, technical details",
  "workflowIntegration": "How it fits SWH stack (Paperclip, Claude, Gemini, Codex, multi-agent, OpenClaw). Does it replace something? What does it optimize?",
  "nativeImprovement": "Can we take the core idea and build something better for ourselves? How?",
  "competitiveAnalysis": "Can we beat the original? Monetize it? (improve → GitHub → traction → acquisition path)",
  "conviction": <number between 0-100>
}

Remember: Default to NO. Be extremely skeptical. Most items are noise.`;

interface Tier1Classification {
  id: string;
  tier: TweetTier;
  score: number;
  reason: string;
}

/**
 * Tier 1: batch classify up to 50 tweets per Haiku call.
 * Classifies as signal (>=0.7)/noise (0.3-0.7)/clickbait (<0.3).
 * Returns ScoredItems with tweetScore attached.
 */
export async function scoreTweetsTier1(items: ResearchItem[]): Promise<ScoredItem[]> {
  if (items.length === 0) return [];

  const results: ScoredItem[] = [];

  for (let i = 0; i < items.length; i += TIER1_BATCH_SIZE) {
    const batch = items.slice(i, i + TIER1_BATCH_SIZE);

    const tweetsText = batch
      .map(item => `ID: ${item.id}\nTitle: ${item.title}\nSummary: ${item.summary}`)
      .join('\n\n');

    try {
      const response = await anthropic.messages.create({
        model: HAIKU_MODEL,
        max_tokens: 4096,
        system: TIER1_SYSTEM_PROMPT,
        messages: [
          { role: 'user', content: TIER1_USER_PROMPT.replace('{tweets}', tweetsText) },
        ],
      });

      const content = response.content[0];
      if (!content || content.type !== 'text') {
        console.warn(`[tweetScorer] Tier 1: invalid response for batch starting at index ${i}`);
        pushNoiseFallback(batch, results, 'Tier 1 classification failed');
        continue;
      }

      let classifications: Tier1Classification[];
      try {
        const jsonMatch = content.text.match(/\[[\s\S]*\]/);
        if (!jsonMatch) throw new Error('No JSON array found in response');
        classifications = JSON.parse(jsonMatch[0]) as Tier1Classification[];
      } catch (parseError) {
        console.warn(`[tweetScorer] Tier 1: failed to parse JSON for batch at index ${i}:`, parseError);
        pushNoiseFallback(batch, results, 'Tier 1 parse failed');
        continue;
      }

      const classMap = new Map<string, Tier1Classification>(
        classifications.map(c => [c.id, c])
      );

      for (const item of batch) {
        const cls = classMap.get(item.id);
        if (cls) {
          results.push({
            ...item,
            tweetScore: {
              tier: cls.tier,
              score: cls.score,
              reason: cls.reason,
            },
          });
        } else {
          results.push({
            ...item,
            tweetScore: { tier: 'noise', score: 0.5, reason: 'Not classified by Tier 1' },
          });
        }
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`[tweetScorer] Tier 1: API error for batch at index ${i}:`, msg);
      pushNoiseFallback(batch, results, 'Tier 1 API error');
    }
  }

  return results;
}

function pushNoiseFallback(batch: ResearchItem[], results: ScoredItem[], reason: string): void {
  for (const item of batch) {
    results.push({
      ...item,
      tweetScore: { tier: 'noise', score: 0.5, reason },
    });
  }
}

/**
 * Tier 2: deep-analyze signal tweets only using Sonnet.
 * Fills item.deepAnalysis and item.relevanceScore = deepAnalysis.conviction.
 * Non-signal items are returned with relevanceScore: 0.
 */
export async function scoreTweetsTier2(items: ScoredItem[]): Promise<ResearchItem[]> {
  const results: ResearchItem[] = [];

  for (const item of items) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { tweetScore: _ts, ...baseItem } = item;

    if (item.tweetScore.tier !== 'signal') {
      results.push({ ...baseItem, relevanceScore: 0 });
      continue;
    }

    try {
      const userPrompt = TIER2_USER_PROMPT
        .replace('{title}', item.title)
        .replace('{summary}', item.summary)
        .replace('{url}', item.url)
        .replace('{source}', item.source)
        .replace('{category}', item.category)
        .replace('{tags}', item.tags.join(', '));

      const response = await anthropic.messages.create({
        model: SONNET_MODEL,
        max_tokens: 2048,
        system: TIER2_SYSTEM_PROMPT,
        messages: [
          { role: 'user', content: userPrompt },
        ],
      });

      const content = response.content[0];
      if (!content || content.type !== 'text') {
        console.warn(`[tweetScorer] Tier 2: invalid response for item ${item.id}`);
        results.push({ ...baseItem });
        continue;
      }

      let analysis: DeepAnalysis;
      try {
        const jsonMatch = content.text.match(/\{[\s\S]*\}/);
        if (!jsonMatch) throw new Error('No JSON object found');
        analysis = JSON.parse(jsonMatch[0]) as DeepAnalysis;
      } catch (parseError) {
        console.warn(`[tweetScorer] Tier 2: failed to parse JSON for item ${item.id}:`, parseError);
        results.push({ ...baseItem });
        continue;
      }

      results.push({
        ...baseItem,
        deepAnalysis: analysis,
        relevanceScore: analysis.conviction,
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`[tweetScorer] Tier 2: API error for item ${item.id}:`, msg);
      results.push({ ...baseItem });
    }
  }

  return results;
}

/**
 * Full pipeline: classify tweets with Tier 1 (Haiku), then deep-analyze signal tweets with Tier 2 (Sonnet).
 */
export async function scoreTwitterItems(items: ResearchItem[]): Promise<ResearchItem[]> {
  if (items.length === 0) return [];

  const tier1Results = await scoreTweetsTier1(items);
  return scoreTweetsTier2(tier1Results);
}
