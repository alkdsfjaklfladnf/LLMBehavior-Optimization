import { runResearch, formatReport } from "../src/research/index";
import * as fs from "fs";
import * as path from "path";

async function main(): Promise<void> {
  const report = await runResearch();
  console.log(formatReport(report));
  console.log(`\nHigh conviction items: ${report.highConvictionItems.length}`);

  // Write report as JSON
  const reportsDir = path.join(process.cwd(), "reports");
  fs.mkdirSync(reportsDir, { recursive: true });

  // Format timestamp from generatedAt (ISO 8601) to YYYY-MM-DD-HHmmss
  const date = new Date(report.generatedAt);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  const seconds = String(date.getUTCSeconds()).padStart(2, "0");
  const filename = `${year}-${month}-${day}-${hours}${minutes}${seconds}.json`;
  const filepath = path.join(reportsDir, filename);

  const jsonOutput = {
    reportType: "research_digest",
    version: 1,
    report,
  };

  fs.writeFileSync(filepath, JSON.stringify(jsonOutput, null, 2));
  console.log(`\nReport written to ${filepath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
