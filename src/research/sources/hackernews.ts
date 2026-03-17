import { ResearchItem } from "../types";
import { categorize, extractTags, flagForOps } from "../categorizer";
import { fetchUrl } from "../http";
import { getSourceConfig } from "../config";

interface HackernewsItem {
  id: number;
  title: string;
  text?: string;
  url?: string;
  by: string;
  time: number; // Unix timestamp
  score?: number;
  descendants?: number;
  type: string; // e.g., "story", "comment", "job"
}

interface HackernewsConfig {
  topN: number;
  filterByKeywords: boolean;
}

// AI/ML keywords for filtering Hacker News stories
const AI_ML_KEYWORDS = [
  "ai",
  "machine learning",
  "ml",
  "llm",
  "large language model",
  "gpt",
  "claude",
  "gemini",
  "llama",
  "mistral",
  "transformer",
  "diffusion",
  "multimodal",
  "vision-language",
  "text-to-image",
  "image generation",
  "stable diffusion",
  "midjourney",
  "dalle",
  "openai",
  "anthropic",
  "google deepmind",
  "meta ai",
  "hugging face",
  "arxiv",
  "paper",
  "model release",
  "benchmark",
  "training",
  "fine-tuning",
  "rlhf",
  "dpo",
  "prompt engineering",
  "rag",
  "retrieval",
  "agent",
  "tool",
  "api",
  "chatgpt",
  "gemini",
];

/**
 * Checks if the title contains AI/ML related keywords.
 */
function containsAIMLKeyword(title: string): boolean {
  const lowerTitle = title.toLowerCase();
  return AI_ML_KEYWORDS.some((keyword) => lowerTitle.includes(keyword));
}

/**
 * Fetches items with concurrency limit.
 */
async function fetchItemsWithConcurrency(
  ids: number[],
  concurrencyLimit: number
): Promise<HackernewsItem[]> {
  const results: HackernewsItem[] = [];
  
  for (let i = 0; i < ids.length; i += concurrencyLimit) {
    const batch = ids.slice(i, i + concurrencyLimit);
    const batchPromises = batch.map(async (id) => {
      try {
        const itemUrl = `https://hacker-news.firebaseio.com/v0/item/${id}.json`;
        const raw = await fetchUrl(itemUrl);
        return JSON.parse(raw) as HackernewsItem;
      } catch (error) {
        console.error(`[research] Failed to fetch HN item ${id}:`, error);
        return null;
      }
    });
    
    const batchResults = await Promise.all(batchPromises);
    results.push(...batchResults.filter((item): item is HackernewsItem => item !== null));
  }
  
  return results;
}

/**
 * Fetches top and new stories from Hacker News.
 * Uses config-driven parameters from config.json.
 * @param topN - Number of stories to fetch from each endpoint (default: 50)
 */
export async function fetchHackerNews(topN: number = 50): Promise<ResearchItem[]> {
  const config = getSourceConfig<HackernewsConfig>("hackernews");
  const filterByKeywords = config.filterByKeywords;
  const limit = topN;
  
  const allResearchItems: ResearchItem[] = [];
  const now = new Date().toISOString();

  try {
    // Fetch top story IDs
    const topStoryIds: number[] = JSON.parse(
      await fetchUrl("https://hacker-news.firebaseio.com/v0/topstories.json")
    );

    // Fetch new story IDs
    const newStoryIds: number[] = JSON.parse(
      await fetchUrl("https://hacker-news.firebaseio.com/v0/newstories.json")
    );

    // Combine IDs and take top N from each
    const topIdsToFetch = topStoryIds.slice(0, limit);
    const newIdsToFetch = newStoryIds.slice(0, limit);

    // Fetch items with concurrency limit of 10
    const [topItems, newItems] = await Promise.all([
      fetchItemsWithConcurrency(topIdsToFetch, 10),
      fetchItemsWithConcurrency(newIdsToFetch, 10),
    ]);

    const allItems = [...topItems, ...newItems];

    // Process each item
    for (const item of allItems) {
      // Only process stories
      if (item.type !== "story") {
        continue;
      }

      // Filter by AI/ML keywords if enabled
      if (filterByKeywords && !containsAIMLKeyword(item.title)) {
        continue;
      }

      const title = item.title;
      const summary = item.text || ""; // Many HN items are links only
      const url = item.url || `https://news.ycombinator.com/item?id=${item.id}`;
      const authors = [item.by];
      const publishedAt = new Date(item.time * 1000).toISOString();

      const researchItem: ResearchItem = {
        id: `hn_${item.id}`,
        source: "hackernews",
        title,
        summary,
        url,
        authors,
        publishedAt,
        category: categorize(title, summary),
        tags: extractTags(title),
        flaggedForOps: flagForOps(title, summary),
        fetchedAt: now,
        relevanceScore: 0,
      };
      allResearchItems.push(researchItem);
    }
  } catch (error) {
    console.error("[research] HackerNews fetch failed:", error);
  }

  return allResearchItems;
}
