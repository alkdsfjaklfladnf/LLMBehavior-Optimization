import { SkillEntry, SkillReport } from "./types";
import { SkillKnowledgeBaseStore } from "./skillKnowledgeBase";
import { fetchAwesomeListSkills } from "./sources/awesome-list";
import { fetchHermesSkills } from "./sources/hermes";
import { fetchClawHubSkillContent } from "./sources/clawhub";
import { scanBatch } from "./scanner";

// Module-level KB store instance (singleton for searchSkills)
let _store: SkillKnowledgeBaseStore | null = null;

function getStore(): SkillKnowledgeBaseStore {
  if (!_store) {
    _store = new SkillKnowledgeBaseStore();
  }
  return _store;
}

/**
 * Full pipeline: fetch from all sources, scan new entries, save to KB.
 * Returns a SkillReport.
 */
export async function runSkillSearch(opts?: {
  skipScan?: boolean;
  maxCategories?: number;
  githubToken?: string;
}): Promise<SkillReport> {
  const store = getStore();

  // Fetch from all sources in parallel, tolerating individual failures
  const [awesomeResults, hermesResults] = await Promise.allSettled([
    fetchAwesomeListSkills({
      maxCategories: opts?.maxCategories,
      githubToken: opts?.githubToken,
    }),
    fetchHermesSkills({ githubToken: opts?.githubToken }),
  ]);

  const awesomeEntries: SkillEntry[] =
    awesomeResults.status === "fulfilled" ? awesomeResults.value : [];
  const hermesEntries: SkillEntry[] =
    hermesResults.status === "fulfilled" ? hermesResults.value : [];

  if (awesomeResults.status === "rejected") {
    console.warn(`[skill-search] awesome-list source failed: ${awesomeResults.reason}`);
  }
  if (hermesResults.status === "rejected") {
    console.warn(`[skill-search] hermes source failed: ${hermesResults.reason}`);
  }

  // ClawHub enriches awesome entries with SKILL.md content descriptions
  const enrichedAwesome = await enrichWithClawHub(awesomeEntries);

  const allNewEntries = [...enrichedAwesome, ...hermesEntries];

  // Scan new entries (LLM analysis) unless skipScan
  const toStore = opts?.skipScan
    ? allNewEntries
    : await scanBatch(allNewEntries);

  // Save to KB and count new items
  const newItemsThisRun = store.save(toStore);

  // Build report from current KB state
  const kb = store.load();
  const bySource: Record<SkillEntry["source"], number> = {
    awesome: 0,
    hermes: 0,
    clawhub: 0,
  };
  const byCategory: Record<string, number> = {};

  for (const item of kb.items) {
    bySource[item.source] = (bySource[item.source] ?? 0) + 1;
    byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
  }

  const topRelevant = [...kb.items]
    .sort((a, b) => b.swhRelevance - a.swhRelevance)
    .slice(0, 10);

  return {
    generatedAt: new Date().toISOString(),
    totalItemsInKb: kb.items.length,
    newItemsThisRun,
    bySource,
    byCategory,
    topRelevant,
  };
}

/**
 * Attempts to enrich awesome-list entries with ClawHub SKILL.md descriptions.
 * Falls back gracefully per entry if ClawHub fetch fails.
 */
async function enrichWithClawHub(entries: SkillEntry[]): Promise<SkillEntry[]> {
  const enriched: SkillEntry[] = [];
  for (const entry of entries) {
    if (entry.source !== "awesome" || !entry.url.includes("clawhub.ai")) {
      enriched.push(entry);
      continue;
    }
    try {
      const content = await fetchClawHubSkillContent(entry.name, entry.url);
      if (content) {
        // Extract first non-empty line after frontmatter as enriched description
        const lines = content.split("\n").filter((l) => l.trim() && !l.startsWith("#") && !l.startsWith("---"));
        const enrichedDescription = lines[0]?.trim() || entry.description;
        enriched.push({ ...entry, description: enrichedDescription });
      } else {
        enriched.push(entry);
      }
    } catch {
      enriched.push(entry);
    }
  }
  return enriched;
}

/**
 * Search the skills KB for entries matching query.
 * Ranks by: exact capability match > semanticSummary keyword match > name match > swhRelevance.
 * Returns top N results (default 20).
 */
export function searchSkills(
  query: string,
  opts?: { limit?: number }
): SkillEntry[] {
  const store = getStore();
  const kb = store.load();
  const limit = opts?.limit ?? 20;
  const q = query.toLowerCase();

  type ScoredEntry = { entry: SkillEntry; score: number };
  const scored: ScoredEntry[] = [];

  for (const entry of kb.items) {
    let score = 0;

    // Exact capability match (highest weight)
    const capMatch = entry.capabilities.some(
      (c) => c.toLowerCase().includes(q) || q.includes(c.toLowerCase())
    );
    if (capMatch) score += 100;

    // Semantic summary keyword match
    if (entry.semanticSummary.toLowerCase().includes(q)) score += 50;

    // Name match
    if (entry.name.toLowerCase().includes(q)) score += 30;

    // Description match
    if (entry.description.toLowerCase().includes(q)) score += 20;

    // Category match
    if (entry.category.toLowerCase().includes(q)) score += 10;

    if (score > 0) {
      // Tiebreak by swhRelevance only when there's already a match
      score += entry.swhRelevance * 0.1;
      scored.push({ entry, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.entry);
}
