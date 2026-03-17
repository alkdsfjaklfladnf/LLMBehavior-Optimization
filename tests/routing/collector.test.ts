import { collectStats } from "../../src/routing/collector";
import { RoutingStatsStore } from "../../src/routing/store";

const MOCK_COMPANY_ID = "company-123";
const MOCK_API_URL = "http://localhost:9999";
const MOCK_API_KEY = "test-key";

const MOCK_DONE_ISSUES = [
  {
    id: "issue-1",
    identifier: "SWH-1",
    title: "implement auth module",
    description: "Build the auth service",
    status: "done",
    priority: "high",
    assigneeAgentId: "agent-a",
    startedAt: "2026-03-17T00:00:00.000Z",
    completedAt: "2026-03-17T02:00:00.000Z",
    createdAt: "2026-03-16T23:00:00.000Z",
  },
  {
    id: "issue-2",
    identifier: "SWH-2",
    title: "research vector databases",
    description: "",
    status: "done",
    priority: "medium",
    assigneeAgentId: "agent-b",
    startedAt: "2026-03-17T01:00:00.000Z",
    completedAt: "2026-03-17T03:00:00.000Z",
    createdAt: "2026-03-17T00:30:00.000Z",
  },
  {
    id: "issue-3",
    identifier: "SWH-3",
    title: "implement payment flow",
    description: "",
    status: "done",
    priority: "critical",
    assigneeAgentId: "agent-a",
    startedAt: "2026-03-17T03:00:00.000Z",
    completedAt: "2026-03-17T05:00:00.000Z",
    createdAt: "2026-03-17T02:00:00.000Z",
  },
  {
    id: "issue-4",
    identifier: "SWH-4",
    title: "no assignee task",
    description: "",
    status: "done",
    priority: "low",
    assigneeAgentId: null,
    startedAt: null,
    completedAt: null,
    createdAt: "2026-03-17T00:00:00.000Z",
  },
];

const MOCK_BLOCKED_ISSUES = [
  {
    id: "issue-5",
    identifier: "SWH-5",
    title: "implement notifications",
    description: "",
    status: "blocked",
    priority: "high",
    assigneeAgentId: "agent-a",
    startedAt: "2026-03-17T04:00:00.000Z",
    completedAt: null,
    createdAt: "2026-03-17T03:30:00.000Z",
  },
  {
    id: "issue-6",
    identifier: "SWH-6",
    title: "blocked but never started",
    description: "",
    status: "blocked",
    priority: "low",
    assigneeAgentId: "agent-b",
    startedAt: null, // No startedAt = excluded
    completedAt: null,
    createdAt: "2026-03-17T00:00:00.000Z",
  },
];

const MOCK_AGENTS = [
  { id: "agent-a", name: "Senior Engineer" },
  { id: "agent-b", name: "Researcher" },
];

function mockFetch(url: string): Promise<Response> {
  if (url.includes("status=done")) {
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve(MOCK_DONE_ISSUES),
    } as Response);
  }
  if (url.includes("status=blocked")) {
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve(MOCK_BLOCKED_ISSUES),
    } as Response);
  }
  if (url.includes("/agents")) {
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve(MOCK_AGENTS),
    } as Response);
  }
  return Promise.resolve({
    ok: false,
    status: 404,
    json: () => Promise.resolve({}),
  } as Response);
}

describe("collectStats", () => {
  let originalFetch: typeof global.fetch;

  beforeEach(() => {
    originalFetch = global.fetch;
    global.fetch = mockFetch as typeof global.fetch;
    // Override store path via jest module mocking is complex; we test via the
    // store separately. Here we verify the returned stats object.
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("returns a RoutingStats object with correct structure", async () => {
    jest.spyOn(RoutingStatsStore.prototype, "save").mockImplementation(() => {});
    const stats = await collectStats(MOCK_API_URL, MOCK_API_KEY, MOCK_COMPANY_ID);

    expect(stats.lastCollected).toBeTruthy();
    expect(typeof stats.lastCollected).toBe("string");
    expect(Array.isArray(stats.outcomes)).toBe(true);
    expect(typeof stats.perAgent).toBe("object");
    expect(typeof stats.perTaskType).toBe("object");

    jest.restoreAllMocks();
  });

  it("excludes issues with no assignee", async () => {
    jest.spyOn(RoutingStatsStore.prototype, "save").mockImplementation(() => {});
    const stats = await collectStats(MOCK_API_URL, MOCK_API_KEY, MOCK_COMPANY_ID);

    // SWH-4 has no assignee, should be excluded
    const ids = stats.outcomes.map((o) => o.taskId);
    expect(ids).not.toContain("issue-4");

    jest.restoreAllMocks();
  });

  it("excludes blocked tasks that were never started", async () => {
    jest.spyOn(RoutingStatsStore.prototype, "save").mockImplementation(() => {});
    const stats = await collectStats(MOCK_API_URL, MOCK_API_KEY, MOCK_COMPANY_ID);

    // SWH-6 has no startedAt, should be excluded
    const ids = stats.outcomes.map((o) => o.taskId);
    expect(ids).not.toContain("issue-6");

    jest.restoreAllMocks();
  });

  it("includes blocked tasks that were started", async () => {
    jest.spyOn(RoutingStatsStore.prototype, "save").mockImplementation(() => {});
    const stats = await collectStats(MOCK_API_URL, MOCK_API_KEY, MOCK_COMPANY_ID);

    const ids = stats.outcomes.map((o) => o.taskId);
    expect(ids).toContain("issue-5");
    const blocked = stats.outcomes.find((o) => o.taskId === "issue-5");
    expect(blocked?.status).toBe("blocked");

    jest.restoreAllMocks();
  });

  it("computes correct per-agent stats", async () => {
    jest.spyOn(RoutingStatsStore.prototype, "save").mockImplementation(() => {});
    const stats = await collectStats(MOCK_API_URL, MOCK_API_KEY, MOCK_COMPANY_ID);

    // agent-a: SWH-1 (done), SWH-3 (done), SWH-5 (blocked) = 2 completed, 1 blocked
    const agentA = stats.perAgent["agent-a"];
    expect(agentA).toBeDefined();
    expect(agentA.totalTasks).toBe(3);
    expect(agentA.completed).toBe(2);
    expect(agentA.blocked).toBe(1);
    expect(agentA.successRate).toBe(67); // 2/3 ≈ 66.7 → rounded 67

    // agent-b: SWH-2 (done) = 1 completed
    const agentB = stats.perAgent["agent-b"];
    expect(agentB).toBeDefined();
    expect(agentB.totalTasks).toBe(1);
    expect(agentB.completed).toBe(1);
    expect(agentB.successRate).toBe(100);

    jest.restoreAllMocks();
  });

  it("computes correct per-task-type stats", async () => {
    jest.spyOn(RoutingStatsStore.prototype, "save").mockImplementation(() => {});
    const stats = await collectStats(MOCK_API_URL, MOCK_API_KEY, MOCK_COMPANY_ID);

    // implementation: SWH-1 (done, agent-a), SWH-3 (done, agent-a), SWH-5 (blocked, agent-a)
    const impl = stats.perTaskType["implementation"];
    expect(impl).toBeDefined();
    expect(impl.total).toBe(3);
    expect(impl.successRate).toBe(67);
    expect(impl.bestAgentId).toBe("agent-a");

    // research: SWH-2 (done, agent-b)
    const research = stats.perTaskType["research"];
    expect(research).toBeDefined();
    expect(research.total).toBe(1);
    expect(research.successRate).toBe(100);

    jest.restoreAllMocks();
  });

  it("resolves agent names from agents API", async () => {
    jest.spyOn(RoutingStatsStore.prototype, "save").mockImplementation(() => {});
    const stats = await collectStats(MOCK_API_URL, MOCK_API_KEY, MOCK_COMPANY_ID);

    const outcome1 = stats.outcomes.find((o) => o.agentId === "agent-a");
    expect(outcome1?.agentName).toBe("Senior Engineer");

    const outcome2 = stats.outcomes.find((o) => o.agentId === "agent-b");
    expect(outcome2?.agentName).toBe("Researcher");

    jest.restoreAllMocks();
  });

  it("computes duration in minutes", async () => {
    jest.spyOn(RoutingStatsStore.prototype, "save").mockImplementation(() => {});
    const stats = await collectStats(MOCK_API_URL, MOCK_API_KEY, MOCK_COMPANY_ID);

    // SWH-1: startedAt 00:00, completedAt 02:00 = 120 minutes
    const outcome1 = stats.outcomes.find((o) => o.taskId === "issue-1");
    expect(outcome1?.durationMinutes).toBe(120);

    jest.restoreAllMocks();
  });
});
