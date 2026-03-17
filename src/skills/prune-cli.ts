import { pruneStaleSkills } from './prune';

async function main() {
  // Parse command-line arguments
  const args = process.argv.slice(2);
  let dryRun = false;
  let maxAgeDays = 7;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--dry-run') {
      dryRun = true;
    } else if (args[i] === '--max-age-days' && i + 1 < args.length) {
      maxAgeDays = parseInt(args[i + 1], 10);
      i++;
    }
  }

  try {
    const result = await pruneStaleSkills({
      agentsDir: 'agents/',
      maxAgeDays,
      dryRun,
    });

    console.log(`Pruned: ${result.pruned.length} skills`);
    if (result.pruned.length > 0) {
      result.pruned.forEach(p => console.log(`  - ${p}`));
    }

    console.log(`Kept: ${result.kept.length} skills`);
  } catch (error) {
    console.error('Error during pruning:', error);
    process.exit(1);
  }
}

main();
