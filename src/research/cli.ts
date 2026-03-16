#!/usr/bin/env ts-node
/**
 * CLI for the AI news research system.
 *
 * Usage:
 *   ts-node src/research/cli.ts [command] [options]
 *
 * Commands:
 *   run     Fetch news, update knowledge base, print report (default)
 *   query   Query knowledge base
 *   stats   Show knowledge base statistics
 */
import { runResearch, formatReport, KnowledgeBaseStore } from "./index";

async function main(): Promise<void> {
  const [, , command = "run", ...args] = process.argv;

  if (command === "run") {
    const report = await runResearch();
    console.log(formatReport(report));
    process.exit(0);
  }

  if (command === "query") {
    const store = new KnowledgeBaseStore();
    const category = args.find((a) => a.startsWith("--category="))?.split("=")[1];
    const opsOnly = args.includes("--ops");
    const limit = parseInt(
      args.find((a) => a.startsWith("--limit="))?.split("=")[1] ?? "10",
      10
    );
    const results = store.query({ category, flaggedForOps: opsOnly || undefined, limit });
    console.log(JSON.stringify(results, null, 2));
    process.exit(0);
  }

  if (command === "stats") {
    const store = new KnowledgeBaseStore();
    const stats = store.stats();
    console.log(JSON.stringify(stats, null, 2));
    process.exit(0);
  }

  console.error(`Unknown command: ${command}`);
  console.error("Usage: ts-node src/research/cli.ts [run|query|stats]");
  process.exit(1);
}

main().catch((err) => {
  console.error("[research cli] fatal:", err);
  process.exit(1);
});
