import { XMLParser } from "fast-xml-parser";
import { ResearchItem } from "../types";
import { categorize, extractTags, flagForOps } from "../categorizer";
import { fetchUrl } from "../http";
import { getSourceConfig } from "../config";

interface AtomEntry {
  id: string | { "#text": string };
  title: string | { "#text": string };
  summary: string | { "#text": string };
  published: string;
  author?: Array<{ name: string }> | { name: string };
}

interface AtomFeed {
  feed?: {
    entry?: AtomEntry | AtomEntry[];
  };
}

interface ArxivConfig {
  limit: number;
  categories: string[];
}

function str(v: string | { "#text": string } | undefined): string {
  if (!v) return "";
  return typeof v === "string" ? v : v["#text"] ?? "";
}

/**
 * Fetches recent papers from arXiv for configured categories.
 * Uses the arXiv Atom API with config-driven parameters.
 */
export async function fetchArxivPapers(): Promise<ResearchItem[]> {
  const config = getSourceConfig<ArxivConfig>("arxiv");
  const limit = config.limit;
  const categories = config.categories.join(" OR cat:");
  const query = encodeURIComponent(`cat:${categories}`);
  const url = `https://export.arxiv.org/api/query?search_query=${query}&sortBy=submittedDate&sortOrder=descending&max_results=${limit}`;

  const xml = await fetchUrl(url);
  const parser = new XMLParser({
    ignoreAttributes: false,
    isArray: (name) => name === "entry" || name === "author",
  });
  const feed = parser.parse(xml) as AtomFeed;
  const entries = feed?.feed?.entry;
  if (!entries) return [];

  const items = Array.isArray(entries) ? entries : [entries];
  const now = new Date().toISOString();

  return items.map((entry) => {
    const rawId = str(entry.id);
    // arXiv IDs look like http://arxiv.org/abs/2312.12345v1
    const arxivId = rawId.replace(/^.*\/abs\//, "").replace(/v\d+$/, "");

    const title = str(entry.title).replace(/\s+/g, " ").trim();
    const summary = str(entry.summary).replace(/\s+/g, " ").trim().slice(0, 500);

    const rawAuthors = entry.author;
    let authors: string[] = [];
    if (Array.isArray(rawAuthors)) {
      authors = rawAuthors.map((a) => a.name ?? "");
    } else if (rawAuthors) {
      authors = [(rawAuthors as { name: string }).name ?? ""];
    }

    return {
      id: `arxiv_${arxivId}`,
      source: "arxiv" as const,
      title,
      summary,
      url: `https://arxiv.org/abs/${arxivId}`,
      authors,
      publishedAt: entry.published ?? now,
      category: categorize(title, summary),
      tags: extractTags(title),
      flaggedForOps: flagForOps(title, summary),
      relevanceScore: 0, // Default to 0, will be scored later
      deepAnalysis: undefined, // Optional, will be analyzed later
      fetchedAt: now,
    };
  });
}
