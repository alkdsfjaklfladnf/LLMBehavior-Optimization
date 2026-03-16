import { ResearchItem, ResearchReport, ALL_CATEGORIES, Category } from "./types";
import { fetchHuggingFacePapers } from "./sources/huggingface";
import { fetchArxivPapers } from "./sources/arxiv";
import { fetchReddit } from "./sources/reddit"; // Add this import
import { KnowledgeBaseStore } from "./knowledgeBase";

export { ResearchItem, ResearchReport, Category } from "./types";
export { KnowledgeBaseStore } from "./knowledgeBase";
export { categorize, flagForOps } from "./categorizer";

export interface RunResearchOptions {
  kbPath?: string;
  hfLimit?: number;
  arxivLimit?: number;
  redditLimit?: number; // Add this
  redditSubreddits?: string[]; // Add this
  /** Suppress console output. */
  silent?: boolean;
}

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
  const [hfItems, arxivItems, redditItems] = await Promise.allSettled([ // Add redditItems
    fetchHuggingFacePapers(opts.hfLimit ?? 20),
    fetchArxivPapers(opts.arxivLimit ?? 20),
    fetchReddit(opts.redditSubreddits ?? ["MachineLearning"], opts.redditLimit ?? 25), // Add fetchReddit call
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

  // Add Reddit items handling
  if (redditItems.status === "fulfilled") {
    log(`[research] Reddit: ${redditItems.value.length} items fetched`);
    allNew.push(...redditItems.value);
  } else {
    console.error("[research] Reddit fetch failed:", redditItems.reason);
  }

  const newCount = store.save(allNew);
  log(`[research] ${newCount} new items added to knowledge base`);

  const kb = store.load();
  const byCategory = Object.fromEntries(
    ALL_CATEGORIES.map((c) => [c, 0])
  ) as Record<Category, number>;
  for (const item of kb.items) {
    byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
  }

  const flaggedForOps = allNew
    .filter((i) => i.flaggedForOps)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, 10);

  const topItems = allNew.slice(0, 5);

  return {
    generatedAt: new Date().toISOString(),
    totalItemsInKb: kb.items.length,
    newItemsThisRun: newCount,
    byCategory,
    flaggedForOps,
    topItems,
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
    ``,
    `## By Category`,
    ...Object.entries(report.byCategory).map(
      ([cat, count]) => `- ${cat}: ${count}`
    ),
  ];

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
