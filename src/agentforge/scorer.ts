// AgentForge — Scorer
// Computes 6-dimension scores from raw metrics

import { DimensionScores, RawMetrics, ForgeConfig } from './types';

export function computeScores(metrics: RawMetrics): DimensionScores {
  return {
    contextEfficiency: scoreContextEfficiency(metrics),
    toolCallEfficiency: scoreToolCallEfficiency(metrics),
    routingAccuracy: scoreRoutingAccuracy(metrics),
    escalationOverhead: scoreEscalationOverhead(metrics),
    decompositionQuality: scoreDecompositionQuality(metrics),
    coordinationCost: scoreCoordinationCost(metrics),
  };
}

export function computeCompositeScore(
  scores: DimensionScores,
  weights: Record<keyof DimensionScores, number>,
): number {
  let totalWeight = 0;
  let weightedSum = 0;

  for (const [key, weight] of Object.entries(weights)) {
    const score = scores[key as keyof DimensionScores];
    weightedSum += score * weight;
    totalWeight += weight;
  }

  return totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : 0;
}

// --- Individual dimension scorers ---

function scoreContextEfficiency(m: RawMetrics): number {
  // Ratio of output tokens to loaded tokens
  // Perfect efficiency = output ~= loaded (everything loaded was used)
  // Typical: output is 30-60% of loaded context
  if (m.totalTokensLoaded === 0) return 50; // neutral if no data
  const ratio = m.totalTokensOutput / m.totalTokensLoaded;
  // ratio 0.0 → score 0, ratio 0.5 → score 75, ratio 1.0 → score 100
  return Math.min(100, Math.round(ratio * 150));
}

function scoreToolCallEfficiency(m: RawMetrics): number {
  // Productive tool calls / total tool calls
  if (m.totalToolCalls === 0) return 50;
  const ratio = m.productiveToolCalls / m.totalToolCalls;
  return Math.round(ratio * 100);
}

function scoreRoutingAccuracy(m: RawMetrics): number {
  // Tasks completed / total tasks (done + blocked)
  const total = m.taskOutcomes.length;
  if (total === 0) return 50;
  const completed = m.taskOutcomes.filter(t => t.status === 'done').length;
  return Math.round((completed / total) * 100);
}

function scoreEscalationOverhead(m: RawMetrics): number {
  // Inverted: 100 = no unnecessary escalations, 0 = all escalations were unnecessary
  if (m.escalations === 0) return 100; // no escalations = perfect
  const unnecessaryRatio = m.unnecessaryEscalations / m.escalations;
  return Math.round((1 - unnecessaryRatio) * 100);
}

function scoreDecompositionQuality(m: RawMetrics): number {
  // Tasks completed without reopen / total completed tasks
  const completed = m.taskOutcomes.filter(t => t.status === 'done');
  if (completed.length === 0) return 50;
  const cleanCompletions = completed.filter(t => !t.wasReopened).length;
  return Math.round((cleanCompletions / completed.length) * 100);
}

function scoreCoordinationCost(m: RawMetrics): number {
  // Inverted: 100 = no coordination overhead, 0 = all heartbeats are coordination
  if (m.totalHeartbeats === 0) return 50;
  const productiveRatio = 1 - (m.coordinationHeartbeats / m.totalHeartbeats);
  return Math.round(productiveRatio * 100);
}

// --- Utilities ---

export function findWeakestDimension(scores: DimensionScores): keyof DimensionScores {
  let weakest: keyof DimensionScores = 'contextEfficiency';
  let lowestScore = 101;

  for (const [key, score] of Object.entries(scores)) {
    if (score < lowestScore) {
      lowestScore = score;
      weakest = key as keyof DimensionScores;
    }
  }

  return weakest;
}

export function formatScores(scores: DimensionScores, composite: number): string {
  const lines = [
    `Composite: ${composite}/100`,
    '',
    `  Context efficiency:    ${scores.contextEfficiency}/100`,
    `  Tool call efficiency:  ${scores.toolCallEfficiency}/100`,
    `  Routing accuracy:      ${scores.routingAccuracy}/100`,
    `  Escalation overhead:   ${scores.escalationOverhead}/100`,
    `  Decomposition quality: ${scores.decompositionQuality}/100`,
    `  Coordination cost:     ${scores.coordinationCost}/100`,
  ];
  return lines.join('\n');
}
