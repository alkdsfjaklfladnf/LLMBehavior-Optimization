import { runResearch, formatReport } from "../src/research/index";

async function main(): Promise<void> {
  const report = await runResearch();
  console.log(formatReport(report));
  console.log(`\nHigh conviction items: ${report.highConvictionItems.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
