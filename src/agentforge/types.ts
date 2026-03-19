// AgentForge — Autonomous Agent System Optimizer
// Core type definitions

export interface DimensionScores {
  contextEfficiency: number;     // 0-100: tokens loaded vs tokens that influenced output
  toolCallEfficiency: number;    // 0-100: productive calls vs total calls
  routingAccuracy: number;       // 0-100: success rate weighted by token efficiency
  escalationOverhead: number;    // 0-100: necessary vs unnecessary escalations (inverted: 100=no waste)
  decompositionQuality: number;  // 0-100: tasks completed without reopen
  coordinationCost: number;      // 0-100: productive tokens vs coordination tokens (inverted: 100=no overhead)
}

export const DIMENSION_WEIGHTS: Record<keyof DimensionScores, number> = {
  contextEfficiency: 0.15,
  toolCallEfficiency: 0.25,
  routingAccuracy: 0.20,
  escalationOverhead: 0.15,
  decompositionQuality: 0.10,
  coordinationCost: 0.15,
};

export type MutationType =
  | 'agents_md_trim'
  | 'agents_md_reorder'
  | 'agents_md_add_rule'
  | 'agents_md_remove_rule'
  | 'routing_rule_change'
  | 'tool_limit_adjust'
  | 'context_budget_adjust'
  | 'escalation_threshold'
  | 'decompose_granularity'
  | 'org_hierarchy_shortcut';

export interface Mutation {
  type: MutationType;
  target: string;           // file path being mutated
  description: string;      // human-readable what changed
  diff: string;             // before/after text
  hypothesis: string;       // why this should help
  dimension: keyof DimensionScores; // which dimension it targets
}

export type ExperimentStatus = 'baseline' | 'kept' | 'discarded' | 'running';

export interface Experiment {
  id: number;
  status: ExperimentStatus;
  mutation: Mutation | null;
  scores: DimensionScores;
  compositeScore: number;
  heartbeatsRun: number;
  tokensUsed: number;
  tasksCompleted: number;
  tasksBlocked: number;
  startedAt: string;
  finishedAt: string | null;
  rawMetrics: RawMetrics;
}

export interface RawMetrics {
  totalToolCalls: number;
  productiveToolCalls: number;
  totalTokensLoaded: number;
  totalTokensOutput: number;
  escalations: number;
  unnecessaryEscalations: number;
  tasksReopened: number;
  coordinationHeartbeats: number;
  totalHeartbeats: number;
  taskOutcomes: TaskOutcomeRecord[];
}

export interface TaskOutcomeRecord {
  taskId: string;
  agentId: string;
  agentName: string;
  status: 'done' | 'blocked' | 'in_progress';
  toolCalls: number;
  productiveToolCalls: number;
  tokensUsed: number;
  wasReopened: boolean;
  wasEscalated: boolean;
  taskType: string;
}

export interface ExperimentStore {
  projectName: string;
  startedAt: string;
  baselineScore: number;
  bestScore: number;
  bestExperimentId: number;
  currentExperiment: number;
  experiments: Experiment[];
  config: ForgeConfig;
}

export interface ForgeConfig {
  heartbeatsPerExperiment: number;
  maxExperiments: number;
  ceilingScore: number;           // stop if composite score exceeds this (default 95)
  ceilingConsecutive: number;     // stop after N consecutive experiments at ceiling (default 3)
  weights: Record<keyof DimensionScores, number>;
  paperclipApiUrl: string;
  companyId: string;
}

export const DEFAULT_CONFIG: ForgeConfig = {
  heartbeatsPerExperiment: 5,
  maxExperiments: 50,
  ceilingScore: 95,
  ceilingConsecutive: 3,
  weights: { ...DIMENSION_WEIGHTS },
  paperclipApiUrl: 'http://127.0.0.1:3100',
  companyId: '3fffb530-5e8e-4cc9-8f66-46a4ca8dd2d4',
};

// Paperclip API types (subset we need)
export interface PaperclipAgent {
  id: string;
  name: string;
  role: string;
  status: string;
  adapterType: string;
  adapterConfig: Record<string, unknown>;
}

export interface PaperclipIssue {
  id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  assigneeAgentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaperclipComment {
  id: string;
  body: string;
  agentId: string | null;
  createdAt: string;
}

export interface HeartbeatRun {
  id: string;
  agentId: string;
  status: string;
  startedAt: string | null;
  finishedAt: string | null;
  error: string | null;
  usageJson: Record<string, unknown> | null;
}
