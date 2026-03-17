export type TaskStatus = "done" | "blocked";

export type TaskType =
  | "implementation"
  | "research"
  | "review"
  | "config"
  | "test"
  | "infrastructure"
  | "documentation"
  | "decomposition"
  | "other";

export interface TaskOutcome {
  taskId: string;
  identifier: string;
  taskType: TaskType;
  agentId: string;
  agentName: string;
  status: TaskStatus;
  priority: string;
  createdAt: string;
  completedAt: string;
  durationMinutes: number;
}

export interface AgentStats {
  totalTasks: number;
  completed: number;
  blocked: number;
  successRate: number;
  byTaskType: Record<TaskType, number>;
}

export interface TaskTypeStats {
  total: number;
  successRate: number;
  bestAgentId: string | null;
  agents: Record<string, number>;
}

export interface RoutingStats {
  lastCollected: string;
  outcomes: TaskOutcome[];
  perAgent: Record<string, AgentStats>;
  perTaskType: Record<TaskType, TaskTypeStats>;
}
