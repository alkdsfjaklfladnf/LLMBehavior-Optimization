// AgentForge — CLI Entry Point

import { runBaseline, runExperimentLoop, showScores, revertExperiments } from './runner';
import { DEFAULT_CONFIG, ForgeConfig } from './types';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === '--help' || command === '-h') {
    printUsage();
    return;
  }

  const config: ForgeConfig = { ...DEFAULT_CONFIG };

  // Parse flags
  for (let i = 1; i < args.length; i++) {
    switch (args[i]) {
      case '--heartbeats':
        config.heartbeatsPerExperiment = parseInt(args[++i], 10);
        break;
      case '--max-experiments':
        config.maxExperiments = parseInt(args[++i], 10);
        break;
      case '--ceiling':
        config.ceilingScore = parseInt(args[++i], 10);
        break;
      case '--api-url':
        config.paperclipApiUrl = args[++i];
        break;
      case '--company-id':
        config.companyId = args[++i];
        break;
    }
  }

  switch (command) {
    case 'baseline':
      await runBaseline(config);
      break;

    case 'run':
      await runExperimentLoop(config);
      break;

    case 'scores':
      await showScores(config);
      break;

    case 'revert': {
      const countIdx = args.indexOf('--count');
      const count = countIdx !== -1 ? parseInt(args[countIdx + 1], 10) : 1;
      await revertExperiments(config, count);
      break;
    }

    case 'dashboard':
      // Just generate/update the dashboard without running experiments
      const { loadStore } = await import('./store');
      const { generateDashboard } = await import('./dashboard');
      const store = loadStore();
      generateDashboard(store);
      console.log('Dashboard generated: data/agentforge/dashboard.html');
      break;

    default:
      console.error(`Unknown command: ${command}`);
      printUsage();
      process.exit(1);
  }
}

function printUsage(): void {
  console.log(`
AgentForge — Autonomous Agent System Optimizer

Usage:
  npx ts-node src/agentforge/cli.ts <command> [options]

Commands:
  baseline              Establish baseline scores (run N heartbeats, measure all dimensions)
  run                   Start autonomous optimization loop (mutate → run → score → keep/discard)
  scores                Show current dimension scores
  revert --count N      Revert last N experiments
  dashboard             Regenerate the HTML dashboard

Options:
  --heartbeats N        Heartbeats per experiment (default: 5)
  --max-experiments N   Max experiments before stopping (default: 50)
  --ceiling N           Stop if composite score exceeds N (default: 95)
  --api-url URL         Paperclip API URL (default: http://127.0.0.1:3100)
  --company-id ID       Paperclip company ID

Examples:
  npx ts-node src/agentforge/cli.ts baseline --heartbeats 10
  npx ts-node src/agentforge/cli.ts run --heartbeats 5 --max-experiments 20
  npx ts-node src/agentforge/cli.ts scores
  npx ts-node src/agentforge/cli.ts revert --count 3
`);
}

main().catch(err => {
  console.error('[agentforge] Fatal error:', err);
  process.exit(1);
});
