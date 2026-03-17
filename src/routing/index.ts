import { collectStats } from "./collector";
import { RoutingStatsStore } from "./store";
import { bestAgentForTaskType, allAgentProfiles } from "./query";

const REQUIRED_ENV_VARS = ["PAPERCLIP_API_URL", "PAPERCLIP_API_KEY", "PAPERCLIP_COMPANY_ID"];

function getEnvVar(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function formatTable(data: unknown[][]): string {
  if (data.length === 0) return "";

  const headers = data[0];
  const rows = data.slice(1);

  // Calculate column widths
  const colWidths: number[] = [];
  for (let i = 0; i < headers.length; i++) {
    let maxWidth = String(headers[i]).length;
    for (const row of rows) {
      maxWidth = Math.max(maxWidth, String(row[i]).length);
    }
    colWidths[i] = maxWidth;
  }

  // Format headers
  const headerLine = headers
    .map((h, i) => String(h).padEnd(colWidths[i]))
    .join(" | ");
  const separatorLine = colWidths.map((w) => "-".repeat(w)).join("-+-");

  // Format rows
  const formattedRows = rows.map((row) =>
    row.map((cell, i) => String(cell).padEnd(colWidths[i])).join(" | ")
  );

  return [headerLine, separatorLine, ...formattedRows].join("\n");
}

async function collectCommand(): Promise<void> {
  const apiUrl = getEnvVar("PAPERCLIP_API_URL");
  const apiKey = getEnvVar("PAPERCLIP_API_KEY");
  const companyId = getEnvVar("PAPERCLIP_COMPANY_ID");

  console.log("Collecting routing stats from Paperclip...");
  const stats = await collectStats(apiUrl, apiKey, companyId);

  console.log(`\nStats collected:`);
  console.log(`  Total outcomes: ${stats.outcomes.length}`);
  console.log(`  Agents: ${Object.keys(stats.perAgent).length}`);
  console.log(`  Task types: ${Object.keys(stats.perTaskType).length}`);
  console.log(`  Last collected: ${stats.lastCollected}`);
  console.log(`\nStats saved to data/stats/routing-stats.json`);
}

function queryCommand(taskType: string): void {
  const store = new RoutingStatsStore();
  const stats = store.load();

  if (stats.outcomes.length === 0) {
    console.log("No routing stats available. Run 'collect' first.");
    return;
  }

  const rankings = bestAgentForTaskType(stats, taskType, 20);

  if (rankings.length === 0) {
    console.log(
      `No agents with 20+ samples for task type '${taskType}'. Available types: ${Object.keys(stats.perTaskType).join(", ")}`
    );
    return;
  }

  console.log(`\nBest agents for task type: ${taskType}\n`);
  const table = formatTable([
    ["Agent Name", "Agent ID", "Success Rate", "Sample Count"],
    ...rankings.map((r) => [
      r.agentName,
      r.agentId,
      `${r.successRate}%`,
      String(r.sampleCount),
    ]),
  ]);
  console.log(table);
}

function summaryCommand(): void {
  const store = new RoutingStatsStore();
  const stats = store.load();

  if (stats.outcomes.length === 0) {
    console.log("No routing stats available. Run 'collect' first.");
    return;
  }

  const profiles = allAgentProfiles(stats);

  console.log("\nAll agent profiles\n");
  const table = formatTable([
    ["Agent Name", "Agent ID", "Total Tasks", "Completed", "Blocked", "Success Rate"],
    ...profiles.map((p) => [
      p.agentName,
      p.agentId,
      String(p.totalTasks),
      String(p.completed),
      String(p.blocked),
      `${p.successRate}%`,
    ]),
  ]);
  console.log(table);
}

async function main(): Promise<void> {
  const command = process.argv[2];

  if (command === "collect") {
    await collectCommand();
  } else if (command === "query") {
    const taskType = process.argv[3];
    if (!taskType) {
      console.error("Usage: ts-node src/routing/index.ts query <task-type>");
      process.exit(1);
    }
    queryCommand(taskType);
  } else if (command === "summary") {
    summaryCommand();
  } else {
    console.error("Usage:");
    console.error("  ts-node src/routing/index.ts collect");
    console.error("  ts-node src/routing/index.ts query <task-type>");
    console.error("  ts-node src/routing/index.ts summary");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
