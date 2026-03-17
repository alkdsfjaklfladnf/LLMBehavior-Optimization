import fs from "fs";
import path from "path";
import { RoutingStats, TaskType } from "./types";

const DEFAULT_STATS_PATH = path.join(
  process.cwd(),
  "data",
  "stats",
  "routing-stats.json"
);

function emptyStats(): RoutingStats {
  return {
    lastCollected: new Date().toISOString(),
    outcomes: [],
    perAgent: {},
    perTaskType: {} as Record<TaskType, import("./types").TaskTypeStats>,
  };
}

export class RoutingStatsStore {
  private statsPath: string;

  constructor(statsPath = DEFAULT_STATS_PATH) {
    this.statsPath = statsPath;
  }

  load(): RoutingStats {
    if (!fs.existsSync(this.statsPath)) {
      return emptyStats();
    }
    const raw = fs.readFileSync(this.statsPath, "utf8");
    return JSON.parse(raw) as RoutingStats;
  }

  save(stats: RoutingStats): void {
    const dir = path.dirname(this.statsPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.statsPath, JSON.stringify(stats, null, 2), "utf8");
  }
}
