// AgentForge — Experiment Loop Runner

import { collectMetrics } from './collector';
import { computeScores, computeCompositeScore, formatScores, findWeakestDimension } from './scorer';
import { generateMutation, applyMutation, revertMutation, cleanupBackups } from './mutator';
import { runHeartbeats } from './evaluator';
import { loadStore, saveStore, addExperiment, shouldStop, getLastKeptExperiment } from './store';
import { generateDashboard } from './dashboard';
import { Experiment, ForgeConfig, DimensionScores } from './types';

export async function runBaseline(config: ForgeConfig): Promise<void> {
  console.log('\n=== AgentForge — Establishing Baseline ===\n');
  console.log(`Running ${config.heartbeatsPerExperiment} heartbeats to measure current performance...\n`);

  let store = loadStore();
  store.config = config;

  // Run heartbeats
  const { startTime } = await runHeartbeats(config, config.heartbeatsPerExperiment);

  // Collect metrics
  console.log('\n[agentforge] Collecting metrics...');
  const metrics = await collectMetrics(config, startTime);

  // Score
  const scores = computeScores(metrics);
  const composite = computeCompositeScore(scores, config.weights);

  const experiment: Experiment = {
    id: 0,
    status: 'baseline',
    mutation: null,
    scores,
    compositeScore: composite,
    heartbeatsRun: config.heartbeatsPerExperiment,
    tokensUsed: metrics.totalTokensOutput,
    tasksCompleted: metrics.taskOutcomes.filter(t => t.status === 'done').length,
    tasksBlocked: metrics.taskOutcomes.filter(t => t.status === 'blocked').length,
    startedAt: startTime,
    finishedAt: new Date().toISOString(),
    rawMetrics: metrics,
  };

  store = addExperiment(store, experiment);
  saveStore(store);
  generateDashboard(store);

  console.log('\n=== Baseline Established ===\n');
  console.log(formatScores(scores, composite));
  console.log(`\nWeakest dimension: ${findWeakestDimension(scores)}`);
  console.log(`Tasks: ${experiment.tasksCompleted} completed, ${experiment.tasksBlocked} blocked`);
  console.log('\nDashboard: data/agentforge/dashboard.html');
}

export async function runExperimentLoop(config: ForgeConfig): Promise<void> {
  console.log('\n=== AgentForge — Autonomous Optimization Loop ===\n');

  let store = loadStore();

  if (store.experiments.length === 0) {
    console.log('No baseline found. Running baseline first...\n');
    await runBaseline(config);
    store = loadStore();
  }

  const triedMutations = new Set<string>();
  let consecutiveCeiling = 0;

  while (true) {
    // Check stop conditions
    const stop = shouldStop(store);
    if (stop.stop) {
      console.log(`\n=== Stopping: ${stop.reason} ===`);
      break;
    }

    const lastKept = getLastKeptExperiment(store);
    if (!lastKept) {
      console.log('[agentforge] No baseline experiment found. Aborting.');
      break;
    }

    const experimentId = store.experiments.length;
    console.log(`\n--- Experiment ${experimentId} ---`);

    // Step 1: Analyze weakest dimension
    const weakest = findWeakestDimension(lastKept.scores);
    console.log(`Weakest dimension: ${weakest} (${lastKept.scores[weakest]}/100)`);

    // Step 2: Generate mutation
    const mutation = generateMutation(lastKept.scores, triedMutations);
    if (!mutation) {
      console.log('[agentforge] All mutation strategies exhausted. Stopping.');
      break;
    }

    console.log(`Mutation: ${mutation.description}`);
    console.log(`Target: ${mutation.target}`);
    console.log(`Hypothesis: ${mutation.hypothesis}`);

    // Step 3: Apply mutation
    const backupPath = applyMutation(mutation);
    console.log(`Applied. Backup at ${backupPath}`);

    // Step 4: Run experiment
    console.log(`\nRunning ${config.heartbeatsPerExperiment} heartbeats...`);
    const { startTime } = await runHeartbeats(config, config.heartbeatsPerExperiment);

    // Step 5: Collect & score
    console.log('Collecting metrics...');
    const metrics = await collectMetrics(config, startTime);
    const scores = computeScores(metrics);
    const composite = computeCompositeScore(scores, config.weights);

    // Step 6: Decide — keep or discard
    const improved = composite > lastKept.compositeScore;
    const status = improved ? 'kept' : 'discarded';

    if (!improved) {
      console.log(`\nDISCARD — Score ${composite} <= previous ${lastKept.compositeScore}`);
      revertMutation(mutation);
      console.log('Mutation reverted.');
    } else {
      console.log(`\nKEEP — Score improved: ${lastKept.compositeScore} → ${composite} (+${(composite - lastKept.compositeScore).toFixed(1)})`);
      // Clean up backup since we're keeping
      cleanupBackups();
    }

    // Step 7: Log
    const experiment: Experiment = {
      id: experimentId,
      status: status as 'kept' | 'discarded',
      mutation,
      scores,
      compositeScore: composite,
      heartbeatsRun: config.heartbeatsPerExperiment,
      tokensUsed: metrics.totalTokensOutput,
      tasksCompleted: metrics.taskOutcomes.filter(t => t.status === 'done').length,
      tasksBlocked: metrics.taskOutcomes.filter(t => t.status === 'blocked').length,
      startedAt: startTime,
      finishedAt: new Date().toISOString(),
      rawMetrics: metrics,
    };

    store = addExperiment(store, experiment);
    saveStore(store);
    generateDashboard(store);

    console.log(formatScores(scores, composite));

    // Track ceiling
    if (composite >= config.ceilingScore) {
      consecutiveCeiling++;
    } else {
      consecutiveCeiling = 0;
    }
  }

  console.log('\n=== AgentForge Complete ===');
  console.log(`Experiments run: ${store.experiments.length}`);
  console.log(`Baseline score: ${store.baselineScore}`);
  console.log(`Best score: ${store.bestScore} (experiment #${store.bestExperimentId})`);
  console.log(`Improvement: +${(store.bestScore - store.baselineScore).toFixed(1)} points`);
  console.log('\nDashboard: data/agentforge/dashboard.html');
}

export async function showScores(config: ForgeConfig): Promise<void> {
  const store = loadStore();
  if (store.experiments.length === 0) {
    console.log('No experiments yet. Run `baseline` first.');
    return;
  }

  const last = getLastKeptExperiment(store);
  if (!last) return;

  console.log('\n=== Current Scores ===\n');
  console.log(formatScores(last.scores, last.compositeScore));
  console.log(`\nWeakest: ${findWeakestDimension(last.scores)}`);
  console.log(`Baseline: ${store.baselineScore} → Current best: ${store.bestScore}`);
  console.log(`Total experiments: ${store.experiments.length}`);
  console.log(`Kept: ${store.experiments.filter(e => e.status === 'kept').length}`);
  console.log(`Discarded: ${store.experiments.filter(e => e.status === 'discarded').length}`);
}

export async function revertExperiments(config: ForgeConfig, count: number): Promise<void> {
  const store = loadStore();
  const toRevert = store.experiments.splice(-count);

  for (const exp of toRevert) {
    if (exp.mutation && exp.status === 'kept') {
      revertMutation(exp.mutation);
      console.log(`Reverted experiment #${exp.id}: ${exp.mutation.description}`);
    }
  }

  // Recalculate best
  store.bestScore = 0;
  store.bestExperimentId = -1;
  for (const exp of store.experiments) {
    if ((exp.status === 'kept' || exp.status === 'baseline') && exp.compositeScore > store.bestScore) {
      store.bestScore = exp.compositeScore;
      store.bestExperimentId = exp.id;
    }
  }
  store.currentExperiment = store.experiments.length - 1;

  saveStore(store);
  generateDashboard(store);
  console.log(`Reverted ${toRevert.length} experiments. Current best: ${store.bestScore}`);
}
