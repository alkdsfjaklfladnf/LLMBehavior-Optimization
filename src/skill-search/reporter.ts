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

  return lines.join("\n");
}
