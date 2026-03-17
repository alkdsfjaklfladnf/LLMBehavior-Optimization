import { ResearchItem, ResearchReport, ALL_CATEGORIES, Category } from "./types";
import { fetchHuggingFacePapers } from "./sources/huggingface";
import { fetchArxivPapers } from "./sources/arxiv";
import { fetchReddit } from "./sources/reddit";
import { fetchTwitter } from "./sources/twitter";
import { fetchHackerNews } from "./sources/hackernews";
import { fetchYouTube } from "./sources/youtube";
import { fetchWebSearch } from "./sources/websearch";
import { KnowledgeBaseStore } from "./knowledgeBase";
import { scoreRelevance } from "./categorizer";
import { analyzeHighScoreItems } from "./deepAnalysis";

export { ResearchItem, ResearchReport, Category, DeepAnalysis } from "./types";
export { KnowledgeBaseStore } from "./knowledgeBase";
export { categorize, flagForOps } from "./categorizer";

export interface RunResearchOptions {
  kbPath?: string;
  /** Suppress console output. */
  silent?: boolean;
}

/** All supported sources. */
const ALL_SOURCES = [
  "huggingface_papers",
  "arxiv",
  "twitter",
  "reddit",
  "hackernews",
  "youtube",
  "websearch",
] as const;

/**
 * Fetch AI news from all sources, categorize, store in the knowledge base,
 * and return a structured report.
 */
export async function runResearch(
  opts: RunResearchOptions = {}
): Promise<ResearchReport> {
  const store = new KnowledgeBaseStore(opts.kbPath);
  const log = opts.silent ? () => {} : console.log.bind(console);

  log("[research] Fetching HuggingFace papers...");
  const [
    hfItems,
    arxivItems,
    redditItems,
    twitterItems,
    hackernewsItems,
    youtubeItems,
    websearchItems,
  ] = await Promise.allSettled([
    fetchHuggingFacePapers(),
    fetchArxivPapers(),
    fetchReddit(),
    fetchTwitter(),
    fetchHackerNews(),
    fetchYouTube(["@lexfridman"]),
    fetchWebSearch(["AI news", "LLM developments"]),
  ]);

  const allNew: ResearchItem[] = [];

  if (hfItems.status === "fulfilled") {
    log(`[research] HuggingFace: ${hfItems.value.length} items fetched`);
    allNew.push(...hfItems.value);
  } else {
    console.error("[research] HuggingFace fetch failed:", hfItems.reason);
  }

  if (arxivItems.status === "fulfilled") {
    log(`[research] arXiv: ${arxivItems.value.length} items fetched`);
    allNew.push(...arxivItems.value);
  } else {
    console.error("[research] arXiv fetch failed:", arxivItems.reason);
  }

  if (redditItems.status === "fulfilled") {
    log(`[research] Reddit: ${redditItems.value.length} items fetched`);
    allNew.push(...redditItems.value);
  } else {
    console.error("[research] Reddit fetch failed:", redditItems.reason);
  }

  if (twitterItems.status === "fulfilled") {
    log(`[research] Twitter: ${twitterItems.value.length} items fetched`);
    allNew.push(...twitterItems.value);
  } else {
    console.error("[research] Twitter fetch failed:", twitterItems.reason);
  }

  if (hackernewsItems.status === "fulfilled") {
    log(`[research] Hackernews: ${hackernewsItems.value.length} items fetched`);
    allNew.push(...hackernewsItems.value);
  } else {
    console.error("[research] Hackernews fetch failed:", hackernewsItems.reason);
  }

  if (youtubeItems.status === "fulfilled") {
    log(`[research] YouTube: ${youtubeItems.value.length} items fetched`);
    allNew.push(...youtubeItems.value);
  } else {
    console.error("[research] YouTube fetch failed:", youtubeItems.reason);
  }

  if (websearchItems.status === "fulfilled") {
    log(`[research] Websearch: ${websearchItems.value.length} items fetched`);
    allNew.push(...websearchItems.value);
  } else {
    console.error("[research] Websearch fetch failed:", websearchItems.reason);
  }

  // Tier 1: Score all items by SWH stack proximity
  for (const item of allNew) {
    item.relevanceScore = scoreRelevance(item.title, item.summary);
  }
  log(`[research] Scored ${allNew.length} items`);

  // Tier 2: Deep analysis on high-score items (relevanceScore >= 80)
  const analyzedCount = allNew.filter((i) => i.relevanceScore >= 80).length;
  log(`[research] Running Tier 2 deep analysis on ${analyzedCount} candidates...`);
  const allItems = await analyzeHighScoreItems(allNew);

  const highConvictionItems = allItems.filter((i) => i.deepAnalysis !== undefined);
  const rejectedCount = analyzedCount - highConvictionItems.length;
  log(`[research] Tier 2: ${highConvictionItems.length} high-conviction, ${rejectedCount} rejected`);

  const newCount = store.save(allItems);
  log(`[research] ${newCount} new items added to knowledge base`);

  const kb = store.load();

  // Compute byCategory
  const byCategory = Object.fromEntries(
    ALL_CATEGORIES.map((c) => [c, 0])
  ) as Record<Category, number>;
  for (const item of kb.items) {
    byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
  }

  // Compute bySource
  const bySource = Object.fromEntries(
    ALL_SOURCES.map((s) => [s, 0])
  ) as Record<ResearchItem["source"], number>;
  for (const item of allItems) {
    bySource[item.source] = (bySource[item.source] ?? 0) + 1;
  }

  // flaggedForOps: high-conviction items first, then other ops-flagged items
  const highConvictionIds = new Set(highConvictionItems.map((i) => i.id));
  const flaggedForOps = [
    ...highConvictionItems,
    ...allItems.filter((i) => i.flaggedForOps && !highConvictionIds.has(i.id)),
  ]
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, 10);

  // topItems: high-conviction items first, then fill remaining slots
  const topItems = [
    ...highConvictionItems,
    ...allItems.filter((i) => !highConvictionIds.has(i.id)),
  ].slice(0, 5);

  return {
    generatedAt: new Date().toISOString(),
    totalItemsInKb: kb.items.length,
    newItemsThisRun: newCount,
    byCategory,
    bySource,
    flaggedForOps,
    topItems,
    highConvictionItems,
    analyzedCount,
    rejectedCount,
  };
}

/** Format a research report as human-readable markdown. */
export function formatReport(report: ResearchReport): string {
  const lines: string[] = [
    `# AI Research Report`,
    `Generated: ${report.generatedAt}`,
    ``,
    `## Summary`,
    `- **New items this run:** ${report.newItemsThisRun}`,
    `- **Total in knowledge base:** ${report.totalItemsInKb}`,
    `- **Tier 2 analyzed:** ${report.analyzedCount} (${report.highConvictionItems.length} passed, ${report.rejectedCount} rejected)`,
    ``,
    `## By Category`,
    ...Object.entries(report.byCategory).map(
      ([cat, count]) => `- ${cat}: ${count}`
    ),
    ``,
    `## By Source`,
    ...Object.entries(report.bySource).map(
      ([source, count]) => `- ${source}: ${count}`
    ),
  ];

  if (report.highConvictionItems.length > 0) {
    lines.push(``, `## High Conviction Items (${report.highConvictionItems.length})`);
    for (const item of report.highConvictionItems) {
      lines.push(``, `### ${item.title}`);
      lines.push(`- Source: ${item.source} | Category: ${item.category} | Conviction: ${item.deepAnalysis!.conviction}`);
      lines.push(`- URL: ${item.url}`);
      lines.push(`- ${item.deepAnalysis!.digest}`);
    }
  }

  if (report.flaggedForOps.length > 0) {
    lines.push(``, `## Flagged for Ops (${report.flaggedForOps.length})`);
    for (const item of report.flaggedForOps) {
      lines.push(``, `### ${item.title}`);
      lines.push(`- Source: ${item.source} | Category: ${item.category}`);
      lines.push(`- URL: ${item.url}`);
      lines.push(`- ${item.summary}`);
    }
  }

  if (report.topItems.length > 0) {
    lines.push(``, `## Top New Items`);
    for (const item of report.topItems) {
      lines.push(``, `### ${item.title}`);
      lines.push(`- [${item.source}] ${item.url}`);
      lines.push(`- ${item.summary.slice(0, 200)}...`);
    }
  }

  return lines.join("\n");
}
