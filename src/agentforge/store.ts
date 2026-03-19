// AgentForge — Persistent Experiment Store

import fs from 'fs';
import path from 'path';
import { ExperimentStore, Experiment, ForgeConfig, DEFAULT_CONFIG } from './types';

const STORE_DIR = path.join(process.cwd(), 'data', 'agentforge');
const STORE_FILE = path.join(STORE_DIR, 'experiments.json');

export function loadStore(): ExperimentStore {
  if (!fs.existsSync(STORE_FILE)) {
    return createEmptyStore();
  }
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    return JSON.parse(raw) as ExperimentStore;
  } catch {
    return createEmptyStore();
  }
}

export function saveStore(store: ExperimentStore): void {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

export function createEmptyStore(config?: Partial<ForgeConfig>): ExperimentStore {
  return {
    projectName: 'agentforge',
    startedAt: new Date().toISOString(),
    baselineScore: 0,
    bestScore: 0,
    bestExperimentId: -1,
    currentExperiment: -1,
    experiments: [],
    config: { ...DEFAULT_CONFIG, ...config },
  };
}

export function addExperiment(store: ExperimentStore, experiment: Experiment): ExperimentStore {
  store.experiments.push(experiment);
  store.currentExperiment = experiment.id;

  if (experiment.status === 'baseline') {
    store.baselineScore = experiment.compositeScore;
    store.bestScore = experiment.compositeScore;
    store.bestExperimentId = experiment.id;
  } else if (experiment.status === 'kept' && experiment.compositeScore > store.bestScore) {
    store.bestScore = experiment.compositeScore;
    store.bestExperimentId = experiment.id;
  }

  return store;
}

export function getLastKeptExperiment(store: ExperimentStore): Experiment | null {
  for (let i = store.experiments.length - 1; i >= 0; i--) {
    if (store.experiments[i].status === 'kept' || store.experiments[i].status === 'baseline') {
      return store.experiments[i];
    }
  }
  return null;
}

export function getExperimentById(store: ExperimentStore, id: number): Experiment | undefined {
  return store.experiments.find(e => e.id === id);
}

export function shouldStop(store: ExperimentStore): { stop: boolean; reason: string } {
  const { config, experiments } = store;

  // Max experiments reached
  if (experiments.length >= config.maxExperiments) {
    return { stop: true, reason: `Max experiments reached (${config.maxExperiments})` };
  }

  // Ceiling score reached for N consecutive experiments
  const recent = experiments.slice(-config.ceilingConsecutive);
  if (recent.length >= config.ceilingConsecutive &&
      recent.every(e => e.compositeScore >= config.ceilingScore)) {
    return { stop: true, reason: `Ceiling score (${config.ceilingScore}) maintained for ${config.ceilingConsecutive} consecutive experiments` };
  }

  return { stop: false, reason: '' };
}

export function getScoreProgression(store: ExperimentStore): Array<{ id: number; score: number; status: string }> {
  return store.experiments.map(e => ({
    id: e.id,
    score: e.compositeScore,
    status: e.status,
  }));
}
