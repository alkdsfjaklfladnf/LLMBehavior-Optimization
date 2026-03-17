import { ResearchItem } from "../types";
import { categorize, extractTags, flagForOps } from "../categorizer";
import { fetchUrl } from "../http";

const MODIFIERS = ["release", "tutorial", "benchmark", "tool", "framework", "2026"];

export function generateSearchQueries(keywords: string[]): string[] {
  const queries: string[] = [...keywords];
  for (const keyword of keywords) {
    for (const modifier of MODIFIERS) {
      queries.push(`${keyword} ${modifier}`);
    }
  }
  return queries;
}

export async function fetchWebSearch(
  keywords: string[],
  limit = 5
): Promise<ResearchItem[]> {
  const apiKey = process.env.JINA_API_KEY;
  if (!apiKey) {
    console.warn("JINA_API_KEY not set, skipping web search");
    return [];
  }

  const now = new Date().toISOString();
  const allItems: ResearchItem[] = [];
  const allUrls = new Set<string>();

  const queries = generateSearchQueries(keywords);

  for (const query of queries) {
    try {
      const url = `https://s.jina.ai/${encodeURIComponent(query)}`;
      const output = await fetchUrl(url);

      const results = output.split("[Web Result]").filter(s => s.trim());
      for (const result of results) {
        const sourceMatch = result.match(/Source: (.*)/);
        const titleMatch = result.match(/Title: (.*)/);
        const publishedMatch = result.match(/Published: (.*)/);
        const contentMatch = result.match(/Content: ([\s\S]*)/);

        if (sourceMatch && titleMatch && contentMatch) {
          const sourceUrl = sourceMatch[1].trim();
          const title = titleMatch[1].trim();
          const publishedAt = publishedMatch ? new Date(publishedMatch[1].trim()).toISOString() : now;
          const summary = contentMatch[1].trim();

          // Aggressive filtering
          const sevenDaysAgo = new Date(now);
          sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
          if (new Date(publishedAt) < sevenDaysAgo) {
            continue;
          }

          const hasKeyword = keywords.some(k => title.toLowerCase().includes(k.toLowerCase()) || summary.toLowerCase().includes(k.toLowerCase()));
          if (!hasKeyword) {
            continue;
          }

          if (allUrls.has(sourceUrl)) {
            continue;
          }

          allUrls.add(sourceUrl);
          const researchItem: ResearchItem = {
            id: `web_${sourceUrl.replace(/https?:\/\//, "").replace(/\//g, "_")}`,
            source: "websearch",
            title,
            summary: summary.slice(0, 500),
            url: sourceUrl,
            authors: [],
            publishedAt,
            category: categorize(title, summary),
            tags: extractTags(title),
            flaggedForOps: flagForOps(title, summary),
            fetchedAt: now,
            relevanceScore: 0,
          };
          allItems.push(researchItem);
        }
      }
      
    } catch (err) {
      console.error(`Failed to fetch web search for query "${query}":`, err);
    }
  }

  return allItems.slice(0, limit);
}
