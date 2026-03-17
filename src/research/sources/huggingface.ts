import { ResearchItem } from "../types";
import { categorize, extractTags, flagForOps } from "../categorizer";
import { fetchUrl } from "../http";
import { getSourceConfig, getQueriesForSource } from "../config";

interface HFPaper {
  id: string;
  title: string;
  summary?: string;
  publishedAt?: string;
  authors?: Array<{ name: string }>;
  upvotes?: number;
}

interface HuggingFaceConfig {
  limit: number;
}

/**
 * Fetches trending papers from the Hugging Face papers API.
 * Uses config-driven limit from config.json
 */
export async function fetchHuggingFacePapers(): Promise<ResearchItem[]> {
  const config = getSourceConfig<HuggingFaceConfig>("huggingface");
  const limit = config.limit;
  const url = `https://huggingface.co/api/papers?limit=${limit}`;
  const raw = await fetchUrl(url);
  const data = JSON.parse(raw) as HFPaper[];

  const now = new Date().toISOString();
  return data.map((paper) => {
    const title = paper.title ?? "(untitled)";
    const summary = paper.summary ?? "";
    return {
      id: `hf_paper_${paper.id}`,
      source: "huggingface_papers" as const,
      title,
      summary: summary.slice(0, 500),
      url: `https://huggingface.co/papers/${paper.id}`,
      authors: (paper.authors ?? []).map((a) => a.name),
      publishedAt: paper.publishedAt ?? now,
      category: categorize(title, summary),
      tags: extractTags(title),
      flaggedForOps: flagForOps(title, summary),
      fetchedAt: now,
      relevanceScore: 0,
    };
  });
}
