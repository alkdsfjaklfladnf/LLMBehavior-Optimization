// AgentForge — Config Mutator
// Generates atomic, reversible mutations to agent configs

import fs from 'fs';
import path from 'path';
import { Mutation, MutationType, DimensionScores } from './types';
import { findWeakestDimension } from './scorer';

const AGENTS_DIR = path.join(process.cwd(), 'agents');

// Mutation strategies per dimension
const STRATEGIES: Record<keyof DimensionScores, MutationStrategy[]> = {
  contextEfficiency: [
    {
      type: 'agents_md_trim',
      description: 'Remove redundant context from AGENTS.md — trim examples, reduce world section',
      pattern: /<world>[\s\S]*?<\/world>/,
      action: 'trim_section',
    },
    {
      type: 'agents_md_add_rule',
      description: 'Add "Do NOT read files for context — your context is pre-loaded"',
      action: 'add_never_rule',
      rule: 'Do NOT read files for exploration or context. Your context is pre-loaded. Only read files you are about to modify.',
    },
  ],
  toolCallEfficiency: [
    {
      type: 'agents_md_add_rule',
      description: 'Add explicit anti-exploration rule to reduce wasted tool calls',
      action: 'add_never_rule',
      rule: 'Do NOT explore the codebase. Read only the files specified in the task. Every tool call must produce a concrete output (file write, status change, or test run).',
    },
    {
      type: 'tool_limit_adjust',
      description: 'Reduce tool call limit to force efficiency',
      action: 'adjust_tool_limit',
      delta: -5,
    },
    {
      type: 'agents_md_add_rule',
      description: 'Add "complete_task within first 80% of tool budget"',
      action: 'add_always_rule',
      rule: 'Plan to call complete_task within the first 80% of your tool call budget. Do not use all calls on reading — reserve calls for writing and completing.',
    },
  ],
  routingAccuracy: [
    {
      type: 'routing_rule_change',
      description: 'Reassign low-success task type to a different agent',
      action: 'reassign_task_type',
    },
  ],
  escalationOverhead: [
    {
      type: 'escalation_threshold',
      description: 'Add "try solving X before escalating" instruction',
      action: 'add_always_rule',
      rule: 'Before escalating or blocking, attempt at least one solution approach. Only block if you genuinely cannot proceed after trying.',
    },
    {
      type: 'agents_md_remove_rule',
      description: 'Remove overly cautious escalation triggers',
      action: 'remove_rule_matching',
      pattern: /escalat|ask CEO|confirm with/i,
    },
  ],
  decompositionQuality: [
    {
      type: 'decompose_granularity',
      description: 'Adjust task size guidelines — make tasks more atomic',
      action: 'add_always_rule',
      rule: 'Each task must be completable in a single heartbeat. If a task requires more than 15 tool calls to complete, it is too large — break it into subtasks.',
    },
  ],
  coordinationCost: [
    {
      type: 'org_hierarchy_shortcut',
      description: 'Add direct assignment capability — skip coordination hop',
      action: 'add_always_rule',
      rule: 'If a task is clearly scoped and the right IC is obvious, assign directly without decomposition. Use #direct tag.',
    },
  ],
};

interface MutationStrategy {
  type: MutationType;
  description: string;
  action: string;
  pattern?: RegExp;
  rule?: string;
  delta?: number;
}

// Track which mutations have been tried to avoid repeats
const triedMutations = new Set<string>();

export function generateMutation(
  scores: DimensionScores,
  triedKeys?: Set<string>,
): Mutation | null {
  const tried = triedKeys || triedMutations;
  const weakest = findWeakestDimension(scores);
  const strategies = STRATEGIES[weakest];

  // Find an untried strategy for the weakest dimension
  for (const strategy of strategies) {
    const key = `${weakest}:${strategy.type}:${strategy.description}`;
    if (tried.has(key)) continue;
    tried.add(key);

    const target = findTargetFile(weakest, strategy);
    if (!target) continue;

    const mutation = buildMutation(strategy, target, weakest);
    if (mutation) return mutation;
  }

  // If all strategies for weakest tried, try second-weakest
  const sorted = Object.entries(scores)
    .sort(([, a], [, b]) => a - b)
    .map(([k]) => k as keyof DimensionScores);

  for (const dim of sorted.slice(1)) {
    const dimStrategies = STRATEGIES[dim];
    for (const strategy of dimStrategies) {
      const key = `${dim}:${strategy.type}:${strategy.description}`;
      if (tried.has(key)) continue;
      tried.add(key);

      const target = findTargetFile(dim, strategy);
      if (!target) continue;

      const mutation = buildMutation(strategy, target, dim);
      if (mutation) return mutation;
    }
  }

  return null; // All mutations exhausted
}

function findTargetFile(
  dimension: keyof DimensionScores,
  strategy: MutationStrategy,
): string | null {
  // For tool call efficiency, target agents with lowest efficiency
  // For now, pick the first AGENTS.md that doesn't already have this rule
  const agentDirs = fs.readdirSync(AGENTS_DIR).filter(d => {
    const agentsFile = path.join(AGENTS_DIR, d, 'AGENTS.md');
    return fs.existsSync(agentsFile);
  });

  if (agentDirs.length === 0) return null;

  // Prioritize IC agents for tool/context efficiency mutations
  const icAgents = ['intern-engineer', 'intern-nemotron', 'intern-healer', 'engineer', 'researcher'];
  const managerAgents = ['founding-engineer'];
  const ceoAgents = ['ceo'];

  let targets: string[];
  if (dimension === 'toolCallEfficiency' || dimension === 'contextEfficiency') {
    targets = icAgents;
  } else if (dimension === 'escalationOverhead' || dimension === 'coordinationCost') {
    targets = [...managerAgents, ...ceoAgents];
  } else {
    targets = agentDirs;
  }

  for (const dir of targets) {
    const filePath = path.join(AGENTS_DIR, dir, 'AGENTS.md');
    if (!fs.existsSync(filePath)) continue;

    // Check if the rule already exists
    if (strategy.rule) {
      const content = fs.readFileSync(filePath, 'utf-8');
      if (content.includes(strategy.rule.substring(0, 40))) continue; // already applied
    }

    return filePath;
  }

  return null;
}

function buildMutation(
  strategy: MutationStrategy,
  target: string,
  dimension: keyof DimensionScores,
): Mutation | null {
  const content = fs.readFileSync(target, 'utf-8');

  switch (strategy.action) {
    case 'add_never_rule':
    case 'add_always_rule': {
      const section = strategy.action === 'add_never_rule' ? 'NEVER:' : 'ALWAYS:';
      const idx = content.indexOf(section);
      if (idx === -1) return null;
      const insertPoint = content.indexOf('\n', idx) + 1;
      const prefix = strategy.action === 'add_never_rule' ? '- ' : '- ';
      const newLine = `${prefix}${strategy.rule}\n`;
      const after = content.slice(0, insertPoint) + newLine + content.slice(insertPoint);
      return {
        type: strategy.type,
        target,
        description: strategy.description,
        diff: `+${newLine.trim()}`,
        hypothesis: `Adding this rule should improve ${dimension} by preventing wasteful behavior`,
        dimension,
      };
    }
    case 'trim_section': {
      if (!strategy.pattern) return null;
      const match = content.match(strategy.pattern);
      if (!match) return null;
      const original = match[0];
      const lines = original.split('\n');
      if (lines.length <= 10) return null; // already compact
      // Trim to first 60% of lines
      const trimmed = lines.slice(0, Math.ceil(lines.length * 0.6)).join('\n') + '\n</world>';
      return {
        type: strategy.type,
        target,
        description: `Trimmed <world> section from ${lines.length} to ${Math.ceil(lines.length * 0.6)} lines`,
        diff: `-${lines.length} lines → +${Math.ceil(lines.length * 0.6)} lines in <world>`,
        hypothesis: 'Shorter context = fewer tokens loaded = better context efficiency',
        dimension,
      };
    }
    default:
      return null;
  }
}

export function applyMutation(mutation: Mutation): string {
  const content = fs.readFileSync(mutation.target, 'utf-8');

  // Save backup
  const backupPath = mutation.target + '.forge-backup';
  fs.writeFileSync(backupPath, content, 'utf-8');

  // Apply based on type
  if (mutation.type === 'agents_md_add_rule' || mutation.type === 'escalation_threshold' ||
      mutation.type === 'decompose_granularity' || mutation.type === 'org_hierarchy_shortcut') {
    const isNever = mutation.diff.includes('Do NOT') || mutation.diff.includes('Never');
    const section = isNever ? 'NEVER:' : 'ALWAYS:';
    const idx = content.indexOf(section);
    if (idx !== -1) {
      const insertPoint = content.indexOf('\n', idx) + 1;
      const rule = mutation.diff.replace(/^\+/, '');
      const newContent = content.slice(0, insertPoint) + `- ${rule}\n` + content.slice(insertPoint);
      fs.writeFileSync(mutation.target, newContent, 'utf-8');
    }
  }

  return backupPath;
}

export function revertMutation(mutation: Mutation): void {
  const backupPath = mutation.target + '.forge-backup';
  if (fs.existsSync(backupPath)) {
    const backup = fs.readFileSync(backupPath, 'utf-8');
    fs.writeFileSync(mutation.target, backup, 'utf-8');
    fs.unlinkSync(backupPath);
  }
}

export function cleanupBackups(): void {
  const agentDirs = fs.readdirSync(AGENTS_DIR);
  for (const dir of agentDirs) {
    const backupPath = path.join(AGENTS_DIR, dir, 'AGENTS.md.forge-backup');
    if (fs.existsSync(backupPath)) {
      fs.unlinkSync(backupPath);
    }
  }
}
