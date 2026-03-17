import { RoutingStats, TaskType } from "./types";

export interface AgentRanking {
  agentId: string;
  agentName: string;
  successRate: number;
  sampleCount: number;
}

export interface AgentProfile {
  agentId: string;
  agentName: string;
  totalTasks: number;
  completed: number;
  blocked: number;
  successRate: number;
}

/**
 * Query for the best agents for a specific task type.
 * Returns agents ranked by success rate (descending).
 * Filters out agents with fewer than minSamples tasks of that type.
 * Returns empty array if no agents meet the threshold.
 */
export function bestAgentForTaskType(
  stats: RoutingStats,
  taskType: string,
  minSamples: number = 20
): AgentRanking[] {
  const taskTypeStats = stats.perTaskType[taskType as TaskType];
  if (!taskTypeStats) {
    return [];
  }

  const rankings: AgentRanking[] = [];

  // For each agent that has done this task type
  for (const agentId of Object.keys(taskTypeStats.agents)) {
    const sampleCount = taskTypeStats.agents[agentId];
    if (sampleCount < minSamples) {
      continue; // Skip agents below threshold
    }

    const agentStats = stats.perAgent[agentId];
    if (!agentStats) continue;

    rankings.push({
      agentId,
      agentName: stats.outcomes.find((o) => o.agentId === agentId)?.agentName || agentId,
      successRate: agentStats.successRate,
      sampleCount,
    });
  }

  // Sort by success rate descending
  rankings.sort((a, b) => b.successRate - a.successRate);

  return rankings;
}

/**
 * Get a summary profile of each agent across all task types.
 */
export function allAgentProfiles(stats: RoutingStats): AgentProfile[] {
  const profiles: AgentProfile[] = [];

  for (const [agentId, agentStats] of Object.entries(stats.perAgent)) {
    // Find agent name from outcomes
    const agentName =
      stats.outcomes.find((o) => o.agentId === agentId)?.agentName || agentId;

    profiles.push({
      agentId,
      agentName,
      totalTasks: agentStats.totalTasks,
      completed: agentStats.completed,
      blocked: agentStats.blocked,
      successRate: agentStats.successRate,
    });
  }

  // Sort by success rate descending
  profiles.sort((a, b) => b.successRate - a.successRate);

  return profiles;
}
