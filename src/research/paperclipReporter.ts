import { ResearchItem, ResearchReport } from "./types";

export interface ReporterConfig {
  apiUrl: string;
  apiKey: string;
  companyId: string;
  digestIssueId: string;
  runId?: string;
  projectId?: string;
  goalId?: string;
}

export interface ReportSummary {
  digestCommentId: string;
  createdIssueIds: string[];
}

export function formatDigestComment(report: ResearchReport): string {
  const lines: string[] = [
    `## AI Research Digest`,
    `Generated: ${report.generatedAt}`,
    ``,
    `| Metric | Value |`,
    `|--------|-------|`,
    `| New items this run | ${report.newItemsThisRun} |`,
    `| Total in KB | ${report.totalItemsInKb} |`,
    `| Tier 2 analyzed | ${report.analyzedCount} |`,
    `| High conviction | ${report.highConvictionItems.length} |`,
    `| Rejected | ${report.rejectedCount} |`,
    ``,
    `### By Source`,
    ...Object.entries(report.bySource).map(([src, count]) => `- **${src}**: ${count}`),
    ``,
    `### By Category`,
    ...Object.entries(report.byCategory).map(([cat, count]) => `- **${cat}**: ${count}`),
  ];

  if (report.highConvictionItems.length > 0) {
    lines.push(``, `### Gold Items (${report.highConvictionItems.length})`);
    for (const item of report.highConvictionItems) {
      lines.push(``, `#### ${item.title}`);
      lines.push(`- **Source:** ${item.source} | **Category:** ${item.category} | **Conviction:** ${item.deepAnalysis!.conviction}`);
      lines.push(`- **URL:** ${item.url}`);
      lines.push(`- ${item.deepAnalysis!.digest}`);
    }
  }

  return lines.join("\n");
}

export function formatHighConvictionIssue(item: ResearchItem): string {
  const da = item.deepAnalysis!;
  return [
    `## Research Item: ${item.title}`,
    ``,
    `**Source:** ${item.source} | **Category:** ${item.category} | **Conviction:** ${da.conviction}`,
    `**URL:** ${item.url}`,
    `**Published:** ${item.publishedAt}`,
    ``,
    `---`,
    ``,
    `### 1. Digest`,
    da.digest,
    ``,
    `### 2. Technical Breakdown`,
    da.technicalBreakdown,
    ``,
    `### 3. Workflow Integration`,
    da.workflowIntegration,
    ``,
    `### 4. Native Improvement`,
    da.nativeImprovement,
    ``,
    `### 5. Competitive Analysis`,
    da.competitiveAnalysis,
  ].join("\n");
}

export async function reportResearchResults(
  report: ResearchReport,
  config: ReporterConfig
): Promise<ReportSummary> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${config.apiKey}`,
  };
  if (config.runId) {
    headers["X-Paperclip-Run-Id"] = config.runId;
  }

  // Step 1 — Post digest comment
  const digestBody = formatDigestComment(report);
  const digestRes = await fetch(
    `${config.apiUrl}/api/issues/${config.digestIssueId}/comments`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ body: digestBody }),
    }
  );

  if (!digestRes.ok) {
    const text = await digestRes.text();
    throw new Error(`Failed to post digest comment: ${digestRes.status} ${text}`);
  }

  const digestJson = (await digestRes.json()) as { id: string };
  const digestCommentId = digestJson.id;

  // Step 2 — Spawn child issues for high-conviction items
  const createdIssueIds: string[] = [];

  for (const item of report.highConvictionItems) {
    const issueBody: Record<string, unknown> = {
      title: `[Research] ${item.title}`,
      description: formatHighConvictionIssue(item),
      parentId: config.digestIssueId,
      priority: "high",
      status: "todo",
      companyId: config.companyId,
    };
    if (config.projectId) issueBody.projectId = config.projectId;
    if (config.goalId) issueBody.goalId = config.goalId;

    const issueRes = await fetch(
      `${config.apiUrl}/api/companies/${config.companyId}/issues`,
      {
        method: "POST",
        headers,
        body: JSON.stringify(issueBody),
      }
    );

    if (!issueRes.ok) {
      const text = await issueRes.text();
      throw new Error(
        `Failed to create child issue for "${item.title}": ${issueRes.status} ${text}`
      );
    }

    const issueJson = (await issueRes.json()) as { id: string };
    createdIssueIds.push(issueJson.id);
  }

  return { digestCommentId, createdIssueIds };
}
