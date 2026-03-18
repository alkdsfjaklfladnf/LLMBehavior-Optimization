// src/research/deepAnalysis.ts

import Anthropic from '@anthropic-ai/sdk';
import { DeepAnalysis, ResearchItem } from './types';

// Initialize Anthropic client - expects ANTHROPIC_API_KEY env var
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const CLAUDE_HAIKU_MODEL = 'claude-3-haiku-20240307';

/**
 * System prompt that enforces EXTREME skepticism.
 * Default stance: "this is noise." The item must prove it is gold.
 */
const SKEPTICAL_SYSTEM_PROMPT = `You are a skeptical investment analyst. Your default answer is NO. 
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

const ANALYSIS_USER_PROMPT = `Analyze the following research item and provide a deep analysis.

Item Title: {title}
Item Summary: {summary}
Item URL: {url}
Source: {source}
Category: {category}
Tags: {tags}
Relevance Score: {relevanceScore}

Provide your analysis in the following JSON format (exactly this structure, no extra text):
{{
  "digest": "One paragraph on why this matters (or why it doesn't)",
  "technicalBreakdown": "What it does, how it works, technical details",
  "workflowIntegration": "How it fits SWH stack (Paperclip, Claude, Gemini, Codex, multi-agent, OpenClaw). Does it replace something? What does it optimize?",
  "nativeImprovement": "Can we take the core idea and build something better for ourselves? How?",
  "competitiveAnalysis": "Can we beat the original? Monetize it? (improve → GitHub → traction → acquisition path)",
  "conviction": <number between 0-100>
}}

Remember: Default to NO. Be extremely skeptical. Most items are noise.`;

interface LLMAnalysisResponse {
  digest: string;
  technicalBreakdown: string;
  workflowIntegration: string;
  nativeImprovement: string;
  competitiveAnalysis: string;
  conviction: number;
}

/**
 * Analyzes a single research item using Claude Haiku.
 * Returns null if conviction < 90 (item rejected).
 * Returns null on error (item flagged for manual review).
 */
export async function analyzeItem(item: ResearchItem): Promise<DeepAnalysis | null> {
  try {
    const userPrompt = ANALYSIS_USER_PROMPT
      .replace('{title}', item.title)
      .replace('{summary}', item.summary)
      .replace('{url}', item.url)
      .replace('{source}', item.source)
      .replace('{category}', item.category)
      .replace('{tags}', item.tags.join(', '))
      .replace('{relevanceScore}', item.relevanceScore.toString());

    const response = await anthropic.messages.create({
      model: CLAUDE_HAIKU_MODEL,
      max_tokens: 2048,
      system: SKEPTICAL_SYSTEM_PROMPT,
      messages: [
        { role: 'user', content: userPrompt }
      ],
    });

    const content = response.content[0];
    if (!content || content.type !== 'text') {
      console.warn(`[deepAnalysis] Invalid response from LLM for item ${item.id}`);
      return null;
    }

    // Parse the JSON response
    let analysis: LLMAnalysisResponse;
    try {
      // Extract JSON from response (handle potential markdown code blocks)
      const jsonMatch = content.text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.warn(`[deepAnalysis] No valid JSON found in LLM response for item ${item.id}`);
        return null;
      }
      analysis = JSON.parse(jsonMatch[0]);
    } catch (parseError) {
      console.warn(`[deepAnalysis] Failed to parse LLM response as JSON for item ${item.id}:`, parseError);
      return null;
    }

    // Validate conviction score
    if (typeof analysis.conviction !== 'number' || analysis.conviction < 0 || analysis.conviction > 100) {
      console.warn(`[deepAnalysis] Invalid conviction score for item ${item.id}: ${analysis.conviction}`);
      return null;
    }

    // Reject items with conviction < 70
    if (analysis.conviction < 70) {
      console.log(`[deepAnalysis] Item ${item.id} rejected with conviction ${analysis.conviction} (< 70)`);
      return null;
    }

    // Build and return the DeepAnalysis
    const deepAnalysis: DeepAnalysis = {
      digest: analysis.digest || '',
      technicalBreakdown: analysis.technicalBreakdown || '',
      workflowIntegration: analysis.workflowIntegration || '',
      nativeImprovement: analysis.nativeImprovement || '',
      competitiveAnalysis: analysis.competitiveAnalysis || '',
      conviction: analysis.conviction,
    };

    console.log(`[deepAnalysis] Item ${item.id} passed with conviction ${analysis.conviction}`);
    return deepAnalysis;

  } catch (error: any) {
    // Handle rate limits and API errors gracefully
    if (error.status === 429 || error.status === 503) {
      console.warn(`[deepAnalysis] Rate limit or service unavailable for item ${item.id}, flagging for manual review`);
    } else if (error.status === 401) {
      console.error(`[deepAnalysis] Invalid API key for Anthropic`);
    } else {
      console.warn(`[deepAnalysis] Error analyzing item ${item.id}: ${error.message}`);
    }
    // Return null to flag for manual review, not crash
    return null;
  }
}

/**
 * Analyzes high-scoring items (relevanceScore >= 80).
 * Filters items first, then runs analyzeItem sequentially on each.
 * Returns updated items with deepAnalysis attached (only for items that passed).
 */
export async function analyzeHighScoreItems(items: ResearchItem[]): Promise<ResearchItem[]> {
  // Filter to high-scoring items
  const highScoreItems = items.filter(item => item.relevanceScore >= 80);
  
  console.log(`[deepAnalysis] Processing ${highScoreItems.length} high-score items (relevance >= 80) out of ${items.length} total`);

  // Process sequentially to respect rate limits
  const updatedItems: ResearchItem[] = [];
  
  for (const item of highScoreItems) {
    const analysis = await analyzeItem(item);
    
    const updatedItem: ResearchItem = {
      ...item,
      deepAnalysis: analysis ?? undefined,
    };
    updatedItems.push(updatedItem);
  }

  // Also include items that didn't meet the threshold (unchanged)
  const lowScoreItems = items.filter(item => item.relevanceScore < 80);
  updatedItems.push(...lowScoreItems);

  return updatedItems;
}
