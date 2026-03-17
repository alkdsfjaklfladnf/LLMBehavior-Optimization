import fs from "fs";
import os from "os";
import path from "path";
import { RoutingStatsStore } from "../../src/routing/store";
import { RoutingStats } from "../../src/routing/types";

function makeTempPath(): string {
  return path.join(os.tmpdir(), `routing-stats-test-${Date.now()}.json`);
}

const EMPTY_STATS: RoutingStats = {
  lastCollected: expect.any(String),
  outcomes: [],
  perAgent: {},
  perTaskType: {} as RoutingStats["perTaskType"],
};

describe("RoutingStatsStore", () => {
  let tmpPath: string;
  let store: RoutingStatsStore;

  beforeEach(() => {
    tmpPath = makeTempPath();
    store = new RoutingStatsStore(tmpPath);
  });

  afterEach(() => {
    if (fs.existsSync(tmpPath)) {
      fs.unlinkSync(tmpPath);
    }
  });

  it("returns empty stats when file does not exist", () => {
    expect(fs.existsSync(tmpPath)).toBe(false);
    const stats = store.load();
    expect(stats.outcomes).toEqual([]);
    expect(stats.perAgent).toEqual({});
    expect(stats.perTaskType).toEqual({});
    expect(typeof stats.lastCollected).toBe("string");
  });

  it("saves stats to disk", () => {
    const stats: RoutingStats = {
      lastCollected: "2026-03-17T00:00:00.000Z",
      outcomes: [],
      perAgent: {},
      perTaskType: {} as RoutingStats["perTaskType"],
    };
    store.save(stats);
    expect(fs.existsSync(tmpPath)).toBe(true);
  });

  it("round-trips stats correctly", () => {
    const stats: RoutingStats = {
      lastCollected: "2026-03-17T00:00:00.000Z",
      outcomes: [
        {
          taskId: "abc-123",
          identifier: "SWH-1",
          taskType: "implementation",
          agentId: "agent-1",
          agentName: "Senior Engineer",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00.000Z",
          completedAt: "2026-03-17T01:00:00.000Z",
          durationMinutes: 60,
        },
      ],
      perAgent: {
        "agent-1": {
          totalTasks: 1,
          completed: 1,
          blocked: 0,
          successRate: 100,
          byTaskType: { implementation: 1 } as RoutingStats["perAgent"][string]["byTaskType"],
        },
      },
      perTaskType: {
        implementation: {
          total: 1,
          successRate: 100,
          bestAgentId: "agent-1",
          agents: { "agent-1": 1 },
        },
      } as unknown as RoutingStats["perTaskType"],
    };

    store.save(stats);
    const loaded = store.load();

    expect(loaded.lastCollected).toBe("2026-03-17T00:00:00.000Z");
    expect(loaded.outcomes).toHaveLength(1);
    expect(loaded.outcomes[0].taskId).toBe("abc-123");
    expect(loaded.perAgent["agent-1"].completed).toBe(1);
    expect(loaded.perTaskType["implementation" as "implementation"].total).toBe(1);
  });

  it("creates parent directory if it does not exist", () => {
    const nestedPath = path.join(
      os.tmpdir(),
      `swh-test-${Date.now()}`,
      "nested",
      "routing-stats.json"
    );
    const nestedStore = new RoutingStatsStore(nestedPath);
    const stats: RoutingStats = {
      lastCollected: "2026-03-17T00:00:00.000Z",
      outcomes: [],
      perAgent: {},
      perTaskType: {} as RoutingStats["perTaskType"],
    };
    nestedStore.save(stats);
    expect(fs.existsSync(nestedPath)).toBe(true);
    // Cleanup
    fs.rmSync(path.dirname(path.dirname(nestedPath)), { recursive: true });
  });

  it("overwrites existing stats on save", () => {
    const first: RoutingStats = {
      lastCollected: "2026-03-17T00:00:00.000Z",
      outcomes: [],
      perAgent: {},
      perTaskType: {} as RoutingStats["perTaskType"],
    };
    const second: RoutingStats = {
      lastCollected: "2026-03-18T00:00:00.000Z",
      outcomes: [],
      perAgent: {},
      perTaskType: {} as RoutingStats["perTaskType"],
    };
    store.save(first);
    store.save(second);
    const loaded = store.load();
    expect(loaded.lastCollected).toBe("2026-03-18T00:00:00.000Z");
  });
});
