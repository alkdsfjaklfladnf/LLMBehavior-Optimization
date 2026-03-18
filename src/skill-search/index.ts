import { SkillEntry, SkillReport, EvaluationStats, SecurityStats, RebuildStats } from "./types";
import { SkillKnowledgeBaseStore } from "./skillKnowledgeBase";
import { fetchAwesomeListSkills } from "./sources/awesome-list";
import { fetchHermesSkills } from "./sources/hermes";
import { fetchClawHubSkillContent } from "./sources/clawhub";
import { scanBatch } from "./scanner";
import { evaluateBatch } from "./evaluator";
import { securityScanBatch } from "./security-scanner";
import { rebuildBatch } from "./rebuilder";
import { EVAL_BATCH_SIZE, SECURITY_BATCH_SIZE, REBUILD_BATCH_SIZE } from "./config";

// Module-level KB store instance (singleton for searchSkills)
let _store: SkillKnowledgeBaseStore | null = null;

function getStore(): SkillKnowledgeBaseStore {
  if (!_store) {
    _store = new SkillKnowledgeBaseStore();
  }
  return _store;
}

/**
 * Full pipeline: fetch from all sources, scan new entries, evaluate, security scan,
 * rebuild flagged skills, and save to KB.
 * Returns a SkillReport.
 *
 * Pipeline steps:
 * 1. Fetch from awesome-list, hermes (parallel), enrich with ClawHub
 * 2. Semantic scan (LLM capability analysis)
 * 3. Evaluate scanned skills (quality + verdict)
 * 4. Security scan evaluated skills (verdict != skip)
 * 5. Rebuild skills with security verdict "needs_rebuild"
 * 6. Save to KB, build report
 */
export async function runSkillSearch(opts?: {
  skipScan?: boolean;
  maxCategories?: number;
  githubToken?: string;
  apiKey?: string;
}): Promise<SkillReport> {
  const store = getStore();

  // ── Step 1: Fetch from all sources in parallel ──────────────────────────────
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

  // ── Step 2: Semantic scan ────────────────────────────────────────────────────
  const scanned = opts?.skipScan
    ? allNewEntries
    : await scanBatch(allNewEntries);

  // ── Step 3: Evaluate ─────────────────────────────────────────────────────────
  const evaluated = await evaluateBatch(scanned, {
    batchSize: EVAL_BATCH_SIZE,
    apiKey: opts?.apiKey,
    githubToken: opts?.githubToken,
  });

  // ── Step 4: Security scan (skip entries with verdict "skip") ─────────────────
  const securityScanned = await securityScanBatch(evaluated, {
    batchSize: SECURITY_BATCH_SIZE,
    apiKey: opts?.apiKey,
  });

  // ── Step 5: Rebuild (entries with security verdict "needs_rebuild") ───────────
  const needsRebuild = securityScanned.filter(
    (e) => e.securityVerdict === "needs_rebuild" && !e.rebuildPath
  );
  let rebuiltEntries: SkillEntry[] = needsRebuild;
  if (needsRebuild.length > 0) {
    rebuiltEntries = await rebuildBatch(needsRebuild, { apiKey: opts?.apiKey });
  }

  // Merge rebuilt entries back into the full set
  const rebuiltMap = new Map(rebuiltEntries.map((e) => [e.id, e]));
  const final = securityScanned.map((e) => rebuiltMap.get(e.id) ?? e);

  // ── Step 6: Save to KB ───────────────────────────────────────────────────────
  const newItemsThisRun = store.save(final);

  // ── Build report ─────────────────────────────────────────────────────────────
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

  // Compute Phase 2 stats from the items processed this run
  const evaluationStats = computeEvaluationStats(final);
  const securityStats = computeSecurityStats(final);
  const rebuildStats = computeRebuildStats(final);

  return {
    generatedAt: new Date().toISOString(),
    totalItemsInKb: kb.items.length,
    newItemsThisRun,
    bySource,
    byCategory,
    topRelevant,
    evaluationStats,
    securityStats,
    rebuildStats,
  };
}

// ── Phase 2 stat helpers ──────────────────────────────────────────────────────

function computeEvaluationStats(entries: SkillEntry[]): EvaluationStats {
  const evaluated = entries.filter((e) => e.evaluatedAt && e.evaluationScore);
  const byVerdict: Record<"adopt" | "evaluate_further" | "skip", number> = {
    adopt: 0,
    evaluate_further: 0,
    skip: 0,
  };
  let totalCQ = 0, totalDQ = 0, totalPU = 0, totalSWH = 0;

  for (const e of evaluated) {
    const v = e.evaluationVerdict ?? "skip";
    byVerdict[v] = (byVerdict[v] ?? 0) + 1;
    if (e.evaluationScore) {
      totalCQ += e.evaluationScore.codeQuality;
      totalDQ += e.evaluationScore.documentationQuality;
      totalPU += e.evaluationScore.practicalUsability;
      totalSWH += e.evaluationScore.swhValuePotential;
    }
  }

  const n = evaluated.length || 1;
  return {
    byVerdict,
    avgScores: {
      codeQuality: Math.round((totalCQ / n) * 10) / 10,
      documentationQuality: Math.round((totalDQ / n) * 10) / 10,
      practicalUsability: Math.round((totalPU / n) * 10) / 10,
      swhValuePotential: Math.round((totalSWH / n) * 10) / 10,
    },
  };
}

function computeSecurityStats(entries: SkillEntry[]): SecurityStats {
  const scanned = entries.filter((e) => e.securityScannedAt);
  const byVerdict: Record<"safe" | "suspicious" | "malicious" | "needs_rebuild", number> = {
    safe: 0,
    suspicious: 0,
    malicious: 0,
    needs_rebuild: 0,
  };
  const patternCounts: Record<string, number> = {};

  for (const e of scanned) {
    const v = e.securityVerdict ?? "suspicious";
    byVerdict[v] = (byVerdict[v] ?? 0) + 1;
    for (const flag of e.staticAnalysisFlags ?? []) {
      patternCounts[flag.pattern] = (patternCounts[flag.pattern] ?? 0) + 1;
    }
  }

  const topFlaggedPatterns = Object.entries(patternCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)
    .map(([pattern, count]) => ({ pattern, count }));

  return { byVerdict, topFlaggedPatterns };
}

function computeRebuildStats(entries: SkillEntry[]): RebuildStats {
  const rebuilt = entries.filter((e) => e.rebuiltAt && e.rebuildPath);
  return {
    rebuiltCount: rebuilt.length,
    rebuildPaths: rebuilt.map((e) => e.rebuildPath!),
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
