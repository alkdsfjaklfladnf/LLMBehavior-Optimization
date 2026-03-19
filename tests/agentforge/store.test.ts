import fs from 'fs';
import path from 'path';
import { loadStore, saveStore, createEmptyStore, addExperiment, shouldStop, getScoreProgression } from '../../src/agentforge/store';
import { Experiment, ExperimentStore, DEFAULT_CONFIG } from '../../src/agentforge/types';

const TEST_DIR = path.join(__dirname, 'tmp-store');
const STORE_FILE = path.join(TEST_DIR, 'experiments.json');

// Override the store path for tests
jest.mock('../../src/agentforge/store', () => {
  const actual = jest.requireActual('../../src/agentforge/store');
  return {
    ...actual,
    // We'll test the pure functions directly
  };
});

function makeExperiment(overrides: Partial<Experiment> = {}): Experiment {
  return {
    id: 0,
    status: 'baseline',
    mutation: null,
    scores: { contextEfficiency: 50, toolCallEfficiency: 40, routingAccuracy: 60, escalationOverhead: 70, decompositionQuality: 80, coordinationCost: 65 },
    compositeScore: 55,
    heartbeatsRun: 5,
    tokensUsed: 5000,
    tasksCompleted: 3,
    tasksBlocked: 1,
    startedAt: '2026-03-19T00:00:00Z',
    finishedAt: '2026-03-19T00:05:00Z',
    rawMetrics: { totalToolCalls: 50, productiveToolCalls: 30, totalTokensLoaded: 8000, totalTokensOutput: 5000, escalations: 2, unnecessaryEscalations: 0, tasksReopened: 0, coordinationHeartbeats: 1, totalHeartbeats: 5, taskOutcomes: [] },
    ...overrides,
  };
}

describe('store', () => {
  test('createEmptyStore returns valid structure', () => {
    const store = createEmptyStore();
    expect(store.experiments).toEqual([]);
    expect(store.baselineScore).toBe(0);
    expect(store.bestScore).toBe(0);
    expect(store.config).toEqual(DEFAULT_CONFIG);
  });

  test('addExperiment sets baseline score for first experiment', () => {
    let store = createEmptyStore();
    const exp = makeExperiment({ id: 0, status: 'baseline', compositeScore: 55 });
    store = addExperiment(store, exp);
    expect(store.baselineScore).toBe(55);
    expect(store.bestScore).toBe(55);
    expect(store.bestExperimentId).toBe(0);
    expect(store.experiments).toHaveLength(1);
  });

  test('addExperiment updates best score on improvement', () => {
    let store = createEmptyStore();
    store = addExperiment(store, makeExperiment({ id: 0, status: 'baseline', compositeScore: 55 }));
    store = addExperiment(store, makeExperiment({ id: 1, status: 'kept', compositeScore: 65 }));
    expect(store.bestScore).toBe(65);
    expect(store.bestExperimentId).toBe(1);
  });

  test('addExperiment does not update best on discard', () => {
    let store = createEmptyStore();
    store = addExperiment(store, makeExperiment({ id: 0, status: 'baseline', compositeScore: 55 }));
    store = addExperiment(store, makeExperiment({ id: 1, status: 'discarded', compositeScore: 45 }));
    expect(store.bestScore).toBe(55);
    expect(store.bestExperimentId).toBe(0);
  });

  test('shouldStop returns true at max experiments', () => {
    let store = createEmptyStore({ maxExperiments: 3 });
    store = addExperiment(store, makeExperiment({ id: 0 }));
    store = addExperiment(store, makeExperiment({ id: 1 }));
    store = addExperiment(store, makeExperiment({ id: 2 }));
    const { stop, reason } = shouldStop(store);
    expect(stop).toBe(true);
    expect(reason).toContain('Max experiments');
  });

  test('shouldStop returns true at ceiling for N consecutive', () => {
    let store = createEmptyStore({ ceilingScore: 90, ceilingConsecutive: 3 });
    store = addExperiment(store, makeExperiment({ id: 0, compositeScore: 92 }));
    store = addExperiment(store, makeExperiment({ id: 1, compositeScore: 93 }));
    store = addExperiment(store, makeExperiment({ id: 2, compositeScore: 91 }));
    const { stop } = shouldStop(store);
    expect(stop).toBe(true);
  });

  test('shouldStop returns false when not at ceiling', () => {
    let store = createEmptyStore({ ceilingScore: 90, ceilingConsecutive: 3 });
    store = addExperiment(store, makeExperiment({ id: 0, compositeScore: 55 }));
    store = addExperiment(store, makeExperiment({ id: 1, compositeScore: 60 }));
    const { stop } = shouldStop(store);
    expect(stop).toBe(false);
  });

  test('getScoreProgression returns id/score/status tuples', () => {
    let store = createEmptyStore();
    store = addExperiment(store, makeExperiment({ id: 0, status: 'baseline', compositeScore: 55 }));
    store = addExperiment(store, makeExperiment({ id: 1, status: 'kept', compositeScore: 65 }));
    store = addExperiment(store, makeExperiment({ id: 2, status: 'discarded', compositeScore: 50 }));
    const progression = getScoreProgression(store);
    expect(progression).toEqual([
      { id: 0, score: 55, status: 'baseline' },
      { id: 1, score: 65, status: 'kept' },
      { id: 2, score: 50, status: 'discarded' },
    ]);
  });
});
