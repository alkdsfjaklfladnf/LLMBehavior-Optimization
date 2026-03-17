import { extractSkills } from './extractor';

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  let agentName: string | undefined;
  let transcriptPath: string | undefined;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--agent' && args[i + 1]) {
      agentName = args[++i];
    } else if (args[i] === '--transcript' && args[i + 1]) {
      transcriptPath = args[++i];
    }
  }

  if (!agentName || !transcriptPath) {
    console.error('Usage: ts-node src/skills/cli.ts --agent <name> --transcript <path>');
    process.exit(1);
  }

  const result = await extractSkills({ agentName, transcriptPath });
  console.log(`Extracted: [${result.extracted.join(', ')}]`);
  console.log(`Skipped: [${result.skipped.join(', ')}]`);
}

main().catch(err => {
  console.error('[skills/cli] Error:', err.message);
  process.exit(1);
});
