// AgentForge — Metrics Collector
// Pulls raw metrics from Paperclip API and agent transcripts

import {
  RawMetrics,
  TaskOutcomeRecord,
  PaperclipAgent,
  PaperclipIssue,
  ForgeConfig,
} from './types';

export async function collectMetrics(
  config: ForgeConfig,
  since: string, // ISO timestamp — collect metrics from this point forward
): Promise<RawMetrics> {
  const agents = await fetchAgents(config);
  const issues = await fetchRecentIssues(config, since);

  const taskOutcomes: TaskOutcomeRecord[] = [];
  let totalToolCalls = 0;
  let productiveToolCalls = 0;
  let escalations = 0;
  let unnecessaryEscalations = 0;
  let tasksReopened = 0;
  let coordinationHeartbeats = 0;
  let totalHeartbeats = 0;
  let totalTokensLoaded = 0;
  let totalTokensOutput = 0;

  const agentMap = new Map(agents.map(a => [a.id, a]));

  for (const issue of issues) {
    const agent = issue.assigneeAgentId ? agentMap.get(issue.assigneeAgentId) : null;
    const comments = await fetchComments(config, issue.id);

    // Estimate tool calls from comments (heuristic: each comment ~3-5 tool calls of context)
    const estimatedToolCalls = Math.max(1, comments.length * 4);
    const isProductive = issue.status === 'done' || issue.status === 'in_review';
    const productiveCalls = isProductive ? Math.ceil(estimatedToolCalls * 0.7) : Math.ceil(estimatedToolCalls * 0.2);

    // Detect escalations: comments mentioning "escalat", "assign", "cannot", "blocked"
    const escalationPatterns = /escalat|cannot assign|no permission|blocked|needs decision/i;
    const wasEscalated = comments.some(c => escalationPatterns.test(c.body));
    if (wasEscalated) {
      escalations++;
      // Unnecessary if the issue was resolved without the escalation target doing anything meaningful
      const resolvedQuickly = issue.status === 'done' && comments.length <= 3;
      if (resolvedQuickly) unnecessaryEscalations++;
    }

    // Detect reopens: status went done→in_progress (heuristic from comments)
    const reopenPattern = /reopen|sent back|request changes|rejected/i;
    const wasReopened = comments.some(c => reopenPattern.test(c.body));
    if (wasReopened) tasksReopened++;

    // Classify heartbeat purpose
    const isCoordination = classifyPurpose(issue, comments) === 'coordination';
    if (isCoordination) coordinationHeartbeats++;
    totalHeartbeats++;

    // Estimate tokens (heuristic: avg comment length * factor)
    const commentTokens = comments.reduce((sum, c) => sum + estimateTokens(c.body), 0);
    const contextTokens = Math.ceil(commentTokens * 1.5); // context loaded is ~1.5x output
    totalTokensOutput += commentTokens;
    totalTokensLoaded += contextTokens;
    totalToolCalls += estimatedToolCalls;
    productiveToolCalls += productiveCalls;

    const taskType = classifyTaskType(issue.title, issue.description);

    taskOutcomes.push({
      taskId: issue.id,
      agentId: issue.assigneeAgentId || 'unassigned',
      agentName: agent?.name || 'unassigned',
      status: issue.status as 'done' | 'blocked' | 'in_progress',
      toolCalls: estimatedToolCalls,
      productiveToolCalls: productiveCalls,
      tokensUsed: commentTokens,
      wasReopened,
      wasEscalated,
      taskType,
    });
  }

  return {
    totalToolCalls,
    productiveToolCalls,
    totalTokensLoaded,
    totalTokensOutput,
    escalations,
    unnecessaryEscalations,
    tasksReopened,
    coordinationHeartbeats,
    totalHeartbeats: Math.max(totalHeartbeats, 1),
    taskOutcomes,
  };
}

function classifyPurpose(
  issue: PaperclipIssue,
  comments: Array<{ body: string }>,
): string {
  const text = `${issue.title} ${issue.description || ''} ${comments.map(c => c.body).join(' ')}`.toLowerCase();

  if (/assign|delegate|escalat|reassign|route|decompos/.test(text) &&
      !/implement|build|create|fix|write|test/.test(text)) {
    return 'coordination';
  }
  if (/research|investigate|analyze|trend|digest/.test(text)) return 'research';
  if (/review|approve|merge|diff|check/.test(text)) return 'review';
  if (/plan|architect|decompos|strategy|roadmap/.test(text)) return 'planning';
  return 'implementation';
}

function classifyTaskType(title: string, description: string): string {
  const text = `${title} ${description || ''}`.toLowerCase();
  if (/implement|build|create|add|wire|fix|refactor/.test(text)) return 'implementation';
  if (/research|investigate|analyze|scan/.test(text)) return 'research';
  if (/review|approve|audit/.test(text)) return 'review';
  if (/test|spec|coverage/.test(text)) return 'test';
  if (/config|setup|env|deploy/.test(text)) return 'config';
  if (/doc|readme|comment/.test(text)) return 'documentation';
  return 'other';
}

function estimateTokens(text: string): number {
  // Rough estimate: ~4 chars per token
  return Math.ceil(text.length / 4);
}

// --- Paperclip API helpers ---

async function fetchAgents(config: ForgeConfig): Promise<PaperclipAgent[]> {
  const res = await fetch(
    `${config.paperclipApiUrl}/api/companies/${config.companyId}/agents`,
  );
  if (!res.ok) throw new Error(`Failed to fetch agents: ${res.status}`);
  return res.json() as Promise<PaperclipAgent[]>;
}

async function fetchRecentIssues(
  config: ForgeConfig,
  since: string,
): Promise<PaperclipIssue[]> {
  // Fetch all non-archived issues
  const res = await fetch(
    `${config.paperclipApiUrl}/api/companies/${config.companyId}/issues`,
  );
  if (!res.ok) throw new Error(`Failed to fetch issues: ${res.status}`);
  const issues = await res.json() as PaperclipIssue[];

  // Filter to issues updated after 'since'
  const sinceDate = new Date(since);
  return issues.filter(i => new Date(i.updatedAt) >= sinceDate);
}

async function fetchComments(
  config: ForgeConfig,
  issueId: string,
): Promise<Array<{ id: string; body: string; agentId: string | null; createdAt: string }>> {
  const res = await fetch(
    `${config.paperclipApiUrl}/api/issues/${issueId}/comments`,
  );
  if (!res.ok) return [];
  const data = await res.json() as Record<string, unknown>;
  return Array.isArray(data) ? data : (data.comments as Array<{ id: string; body: string; agentId: string | null; createdAt: string }>) || [];
}
