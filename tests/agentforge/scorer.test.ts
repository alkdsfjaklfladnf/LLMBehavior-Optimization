import { computeScores, computeCompositeScore, findWeakestDimension } from '../../src/agentforge/scorer';
import { RawMetrics, DIMENSION_WEIGHTS, DimensionScores } from '../../src/agentforge/types';

function makeMetrics(overrides: Partial<RawMetrics> = {}): RawMetrics {
  return {
    totalToolCalls: 100,
    productiveToolCalls: 70,
    totalTokensLoaded: 10000,
    totalTokensOutput: 5000,
    escalations: 4,
    unnecessaryEscalations: 1,
    tasksReopened: 1,
    coordinationHeartbeats: 2,
    totalHeartbeats: 10,
    taskOutcomes: [
      { taskId: '1', agentId: 'a', agentName: 'SE', status: 'done', toolCalls: 20, productiveToolCalls: 15, tokensUsed: 1000, wasReopened: false, wasEscalated: false, taskType: 'implementation' },
      { taskId: '2', agentId: 'a', agentName: 'SE', status: 'done', toolCalls: 15, productiveToolCalls: 12, tokensUsed: 800, wasReopened: false, wasEscalated: false, taskType: 'implementation' },
      { taskId: '3', agentId: 'b', agentName: 'E1', status: 'done', toolCalls: 10, productiveToolCalls: 8, tokensUsed: 500, wasReopened: true, wasEscalated: false, taskType: 'test' },
      { taskId: '4', agentId: 'c', agentName: 'MGR', status: 'blocked', toolCalls: 5, productiveToolCalls: 1, tokensUsed: 200, wasReopened: false, wasEscalated: true, taskType: 'other' },
    ],
    ...overrides,
  };
}

describe('computeScores', () => {
  test('produces scores for all 6 dimensions', () => {
    const scores = computeScores(makeMetrics());
    expect(scores).toHaveProperty('contextEfficiency');
    expect(scores).toHaveProperty('toolCallEfficiency');
    expect(scores).toHaveProperty('routingAccuracy');
    expect(scores).toHaveProperty('escalationOverhead');
    expect(scores).toHaveProperty('decompositionQuality');
    expect(scores).toHaveProperty('coordinationCost');
  });

  test('all scores are 0-100', () => {
    const scores = computeScores(makeMetrics());
    for (const val of Object.values(scores)) {
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThanOrEqual(100);
    }
  });

  test('tool call efficiency = productive/total * 100', () => {
    const scores = computeScores(makeMetrics({ totalToolCalls: 100, productiveToolCalls: 60 }));
    expect(scores.toolCallEfficiency).toBe(60);
  });

  test('routing accuracy = completed/total * 100', () => {
    const scores = computeScores(makeMetrics());
    // 3 done out of 4 total = 75%
    expect(scores.routingAccuracy).toBe(75);
  });

  test('escalation overhead is inverted (100 = no waste)', () => {
    // 1 unnecessary out of 4 = 25% waste → 75 score
    const scores = computeScores(makeMetrics());
    expect(scores.escalationOverhead).toBe(75);
  });

  test('zero escalations = perfect score', () => {
    const scores = computeScores(makeMetrics({ escalations: 0, unnecessaryEscalations: 0 }));
    expect(scores.escalationOverhead).toBe(100);
  });

  test('coordination cost is inverted (100 = no overhead)', () => {
    // 2 coordination out of 10 = 20% overhead → 80 score
    const scores = computeScores(makeMetrics());
    expect(scores.coordinationCost).toBe(80);
  });

  test('decomposition quality counts reopened tasks', () => {
    // 3 done, 1 reopened → 2/3 clean = 67%
    const scores = computeScores(makeMetrics());
    expect(scores.decompositionQuality).toBe(67);
  });
});

describe('computeCompositeScore', () => {
  test('returns weighted average', () => {
    const scores: DimensionScores = {
      contextEfficiency: 80,
      toolCallEfficiency: 60,
      routingAccuracy: 70,
      escalationOverhead: 90,
      decompositionQuality: 85,
      coordinationCost: 75,
    };
    const composite = computeCompositeScore(scores, DIMENSION_WEIGHTS);
    // Manual: 80*.15 + 60*.25 + 70*.20 + 90*.15 + 85*.10 + 75*.15
    // = 12 + 15 + 14 + 13.5 + 8.5 + 11.25 = 74.25
    expect(composite).toBeCloseTo(74.3, 0);
  });
});

describe('findWeakestDimension', () => {
  test('returns dimension with lowest score', () => {
    const scores: DimensionScores = {
      contextEfficiency: 80,
      toolCallEfficiency: 30,
      routingAccuracy: 70,
      escalationOverhead: 90,
      decompositionQuality: 85,
      coordinationCost: 75,
    };
    expect(findWeakestDimension(scores)).toBe('toolCallEfficiency');
  });
});
