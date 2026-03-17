import { classifyTaskType } from "./classifier";
import { RoutingStatsStore } from "./store";
import {
  AgentStats,
  RoutingStats,
  TaskOutcome,
  TaskType,
  TaskTypeStats,
} from "./types";

interface PaperclipIssue {
  id: string;
  identifier: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  assigneeAgentId: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  assigneeAgent?: { name: string; urlKey?: string } | null;
}

interface PaperclipAgent {
  id: string;
  name: string;
}

async function fetchIssues(
  apiUrl: string,
  apiKey: string,
  companyId: string,
  status: string
): Promise<PaperclipIssue[]> {
  const url = `${apiUrl}/api/companies/${companyId}/issues?status=${status}&limit=500`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch issues (status=${status}): ${res.status}`);
  }
  return (await res.json()) as PaperclipIssue[];
}

async function fetchAgents(
  apiUrl: string,
  apiKey: string,
  companyId: string
): Promise<Record<string, string>> {
  const url = `${apiUrl}/api/companies/${companyId}/agents`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) {
    return {};
  }
  const agents = (await res.json()) as PaperclipAgent[];
  const map: Record<string, string> = {};
  for (const agent of agents) {
    map[agent.id] = agent.name;
  }
  return map;
}

function computeDurationMinutes(
  startedAt: string | null,
  completedAt: string | null
): number {
  if (!startedAt || !completedAt) return 0;
  const ms =
    new Date(completedAt).getTime() - new Date(startedAt).getTime();
  return Math.max(0, Math.round(ms / 60000));
}

function buildAgentStats(outcomes: TaskOutcome[]): Record<string, AgentStats> {
  const perAgent: Record<string, AgentStats> = {};

  for (const outcome of outcomes) {
    const { agentId, taskType, status } = outcome;
    if (!perAgent[agentId]) {
      perAgent[agentId] = {
        totalTasks: 0,
        completed: 0,
        blocked: 0,
        successRate: 0,
        byTaskType: {} as Record<TaskType, number>,
      };
    }
    const stats = perAgent[agentId];
    stats.totalTasks++;
    if (status === "done") {
      stats.completed++;
    } else {
      stats.blocked++;
    }
    stats.byTaskType[taskType] = (stats.byTaskType[taskType] ?? 0) + 1;
  }

  // Compute success rates
  for (const stats of Object.values(perAgent)) {
    stats.successRate =
      stats.totalTasks > 0
        ? Math.round((stats.completed / stats.totalTasks) * 100)
        : 0;
  }

  return perAgent;
}

function buildTaskTypeStats(
  outcomes: TaskOutcome[],
  perAgent: Record<string, AgentStats>
): Record<TaskType, TaskTypeStats> {
  const perTaskType: Record<string, TaskTypeStats> = {};

  for (const outcome of outcomes) {
    const { taskType, agentId, status } = outcome;
    if (!perTaskType[taskType]) {
      perTaskType[taskType] = {
        total: 0,
        successRate: 0,
        bestAgentId: null,
        agents: {},
      };
    }
    const stats = perTaskType[taskType];
    stats.total++;
    stats.agents[agentId] = (stats.agents[agentId] ?? 0) + 1;
    void status; // used in successRate computation below
  }

  // Compute success rates and best agent per task type
  for (const [taskType, stats] of Object.entries(perTaskType)) {
    const typeOutcomes = outcomes.filter((o) => o.taskType === taskType);
    const doneCount = typeOutcomes.filter((o) => o.status === "done").length;
    stats.successRate =
      stats.total > 0 ? Math.round((doneCount / stats.total) * 100) : 0;

    // Best agent = highest success rate among agents who did this task type
    let bestAgentId: string | null = null;
    let bestRate = -1;
    for (const agentId of Object.keys(stats.agents)) {
      const agentData = perAgent[agentId];
      if (!agentData) continue;
      const agentTypeOutcomes = typeOutcomes.filter(
        (o) => o.agentId === agentId
      );
      const agentDone = agentTypeOutcomes.filter(
        (o) => o.status === "done"
      ).length;
      const rate =
        agentTypeOutcomes.length > 0
          ? agentDone / agentTypeOutcomes.length
          : 0;
      if (rate > bestRate) {
        bestRate = rate;
        bestAgentId = agentId;
      }
    }
    stats.bestAgentId = bestAgentId;
  }

  return perTaskType as Record<TaskType, TaskTypeStats>;
}

export async function collectStats(
  apiUrl: string,
  apiKey: string,
  companyId: string
): Promise<RoutingStats> {
  const store = new RoutingStatsStore();

  const [doneIssues, blockedIssues, agentNames] = await Promise.all([
    fetchIssues(apiUrl, apiKey, companyId, "done"),
    fetchIssues(apiUrl, apiKey, companyId, "blocked"),
    fetchAgents(apiUrl, apiKey, companyId),
  ]);

  const outcomes: TaskOutcome[] = [];

  for (const issue of doneIssues) {
    if (!issue.assigneeAgentId) continue;
    const taskType = classifyTaskType(
      issue.title,
      issue.description ?? ""
    );
    outcomes.push({
      taskId: issue.id,
      identifier: issue.identifier,
      taskType,
      agentId: issue.assigneeAgentId,
      agentName: agentNames[issue.assigneeAgentId] ?? issue.assigneeAgentId,
      status: "done",
      priority: issue.priority,
      createdAt: issue.createdAt,
      completedAt: issue.completedAt ?? issue.createdAt,
      durationMinutes: computeDurationMinutes(
        issue.startedAt,
        issue.completedAt
      ),
    });
  }

  for (const issue of blockedIssues) {
    // Exclude if never started (no startedAt = cancelled before real work)
    if (!issue.assigneeAgentId || !issue.startedAt) continue;
    const taskType = classifyTaskType(
      issue.title,
      issue.description ?? ""
    );
    outcomes.push({
      taskId: issue.id,
      identifier: issue.identifier,
      taskType,
      agentId: issue.assigneeAgentId,
      agentName: agentNames[issue.assigneeAgentId] ?? issue.assigneeAgentId,
      status: "blocked",
      priority: issue.priority,
      createdAt: issue.createdAt,
      completedAt: issue.startedAt,
      durationMinutes: computeDurationMinutes(issue.startedAt, new Date().toISOString()),
    });
  }

  const perAgent = buildAgentStats(outcomes);
  const perTaskType = buildTaskTypeStats(outcomes, perAgent);

  const stats: RoutingStats = {
    lastCollected: new Date().toISOString(),
    outcomes,
    perAgent,
    perTaskType,
  };

  store.save(stats);
  return stats;
}
