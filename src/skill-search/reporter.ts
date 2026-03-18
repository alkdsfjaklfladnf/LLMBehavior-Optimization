import { SkillReport } from "./types";

/**
 * Returns a human-readable markdown summary of a SkillReport.
 */
export function formatSkillReport(report: SkillReport): string {
  const lines: string[] = [];

  lines.push("# Skill Search Report");
  lines.push("");
  lines.push(`**Generated:** ${report.generatedAt}`);
  lines.push(`**Total skills in KB:** ${report.totalItemsInKb}`);
  lines.push(`**New skills this run:** ${report.newItemsThisRun}`);
  lines.push("");

  lines.push("## By Source");
  for (const [source, count] of Object.entries(report.bySource)) {
    lines.push(`- **${source}**: ${count}`);
  }
  lines.push("");

  lines.push("## By Category");
  const sortedCategories = Object.entries(report.byCategory).sort(
    ([, a], [, b]) => b - a
  );
  for (const [category, count] of sortedCategories.slice(0, 10)) {
    lines.push(`- **${category}**: ${count}`);
  }
  if (sortedCategories.length > 10) {
    lines.push(`- *(${sortedCategories.length - 10} more categories)*`);
  }
  lines.push("");

  lines.push("## Top Relevant Skills");
  if (report.topRelevant.length === 0) {
    lines.push("*No scanned skills yet.*");
  } else {
    for (const skill of report.topRelevant) {
      lines.push(
        `- **[${skill.name}](${skill.url})** (relevance: ${skill.swhRelevance}) — ${skill.semanticSummary || skill.description}`
      );
    }
  }

  // ── Phase 2 stats ───────────────────────────────────────────────────────────

  if (report.evaluationStats) {
    lines.push("");
    lines.push("## Evaluation Stats");
    const { byVerdict, avgScores } = report.evaluationStats;
    const total = byVerdict.adopt + byVerdict.evaluate_further + byVerdict.skip;
    lines.push(`**Evaluated this run:** ${total}`);
    lines.push(`- adopt: ${byVerdict.adopt}`);
    lines.push(`- evaluate_further: ${byVerdict.evaluate_further}`);
    lines.push(`- skip: ${byVerdict.skip}`);
    lines.push("");
    lines.push("**Average scores:**");
    lines.push(`- Code quality: ${avgScores.codeQuality}/10`);
    lines.push(`- Documentation quality: ${avgScores.documentationQuality}/10`);
    lines.push(`- Practical usability: ${avgScores.practicalUsability}/10`);
    lines.push(`- SWH value potential: ${avgScores.swhValuePotential}/10`);
  }

  if (report.securityStats) {
    lines.push("");
    lines.push("## Security Stats");
    const { byVerdict, topFlaggedPatterns } = report.securityStats;
    const total = byVerdict.safe + byVerdict.suspicious + byVerdict.malicious + byVerdict.needs_rebuild;
    lines.push(`**Security-scanned this run:** ${total}`);
    lines.push(`- safe: ${byVerdict.safe}`);
    lines.push(`- suspicious: ${byVerdict.suspicious}`);
    lines.push(`- malicious: ${byVerdict.malicious}`);
    lines.push(`- needs_rebuild: ${byVerdict.needs_rebuild}`);
    if (topFlaggedPatterns.length > 0) {
      lines.push("");
      lines.push("**Top flagged patterns:**");
      for (const { pattern, count } of topFlaggedPatterns) {
        lines.push(`- \`${pattern}\`: ${count}`);
      }
    }
  }

  if (report.rebuildStats) {
    lines.push("");
    lines.push("## Rebuild Stats");
    lines.push(`**Rebuilt this run:** ${report.rebuildStats.rebuiltCount}`);
    if (report.rebuildStats.rebuildPaths.length > 0) {
      lines.push("**Rebuild paths:**");
      for (const p of report.rebuildStats.rebuildPaths) {
        lines.push(`- \`${p}\``);
      }
    }
  }

  return lines.join("\n");
}
