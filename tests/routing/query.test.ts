import {
  bestAgentForTaskType,
  allAgentProfiles,
  AgentRanking,
  AgentProfile,
} from "../../src/routing/query";
import { RoutingStats, TaskOutcome } from "../../src/routing/types";

describe("bestAgentForTaskType", () => {
  it("returns agents ranked by success rate descending", () => {
    const stats: RoutingStats = {
      lastCollected: "2026-03-17T00:00:00Z",
      outcomes: [
        {
          taskId: "t1",
          identifier: "SWH-1",
          taskType: "implementation",
          agentId: "agent-a",
          agentName: "Alice",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
        {
          taskId: "t2",
          identifier: "SWH-2",
          taskType: "implementation",
          agentId: "agent-a",
          agentName: "Alice",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
        {
          taskId: "t3",
          identifier: "SWH-3",
          taskType: "implementation",
          agentId: "agent-a",
          agentName: "Alice",
          status: "blocked",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
        {
          taskId: "t4",
          identifier: "SWH-4",
          taskType: "implementation",
          agentId: "agent-b",
          agentName: "Bob",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
        {
          taskId: "t5",
          identifier: "SWH-5",
          taskType: "implementation",
          agentId: "agent-b",
          agentName: "Bob",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
        {
          taskId: "t6",
          identifier: "SWH-6",
          taskType: "implementation",
          agentId: "agent-b",
          agentName: "Bob",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
      ],
      perAgent: {
        "agent-a": {
          totalTasks: 3,
          completed: 2,
          blocked: 1,
          successRate: 67,
          byTaskType: { implementation: 3, research: 0, review: 0, config: 0, test: 0, infrastructure: 0, documentation: 0, decomposition: 0, other: 0 },
        },
        "agent-b": {
          totalTasks: 3,
          completed: 3,
          blocked: 0,
          successRate: 100,
          byTaskType: { implementation: 3, research: 0, review: 0, config: 0, test: 0, infrastructure: 0, documentation: 0, decomposition: 0, other: 0 },
        },
      },
      perTaskType: {
        implementation: {
          total: 6,
          successRate: 83,
          bestAgentId: "agent-b",
          agents: { "agent-a": 3, "agent-b": 3 },
        },
        research: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        review: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        config: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        test: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        infrastructure: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        documentation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        decomposition: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        other: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
      },
    };

    const result = bestAgentForTaskType(stats, "implementation", 3);

    expect(result).toHaveLength(2);
    expect(result[0].agentId).toBe("agent-b"); // 100% success
    expect(result[0].successRate).toBe(100);
    expect(result[1].agentId).toBe("agent-a"); // 67% success
    expect(result[1].successRate).toBe(67);
  });

  it("filters agents below minSamples threshold", () => {
    const stats: RoutingStats = {
      lastCollected: "2026-03-17T00:00:00Z",
      outcomes: [
        {
          taskId: "t1",
          identifier: "SWH-1",
          taskType: "research",
          agentId: "agent-a",
          agentName: "Alice",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
        {
          taskId: "t2",
          identifier: "SWH-2",
          taskType: "research",
          agentId: "agent-b",
          agentName: "Bob",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
      ],
      perAgent: {
        "agent-a": {
          totalTasks: 1,
          completed: 1,
          blocked: 0,
          successRate: 100,
          byTaskType: { research: 1, implementation: 0, review: 0, config: 0, test: 0, infrastructure: 0, documentation: 0, decomposition: 0, other: 0 },
        },
        "agent-b": {
          totalTasks: 1,
          completed: 1,
          blocked: 0,
          successRate: 100,
          byTaskType: { research: 1, implementation: 0, review: 0, config: 0, test: 0, infrastructure: 0, documentation: 0, decomposition: 0, other: 0 },
        },
      },
      perTaskType: {
        research: {
          total: 2,
          successRate: 100,
          bestAgentId: "agent-a",
          agents: { "agent-a": 1, "agent-b": 1 },
        },
        implementation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        review: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        config: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        test: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        infrastructure: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        documentation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        decomposition: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        other: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
      },
    };

    const result = bestAgentForTaskType(stats, "research", 20);

    expect(result).toHaveLength(0);
  });

  it("returns empty array if task type not found", () => {
    const stats: RoutingStats = {
      lastCollected: "2026-03-17T00:00:00Z",
      outcomes: [],
      perAgent: {},
      perTaskType: {
        implementation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        research: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        review: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        config: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        test: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        infrastructure: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        documentation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        decomposition: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        other: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
      },
    };

    const result = bestAgentForTaskType(stats, "nonexistent", 20);

    expect(result).toHaveLength(0);
  });

  it("uses default minSamples of 20", () => {
    const outcomes: TaskOutcome[] = [];
    const agents = ["agent-a", "agent-b"];

    // Create 30 outcomes for agent-a and 15 for agent-b
    for (let i = 0; i < 30; i++) {
      outcomes.push({
        taskId: `t-${i}`,
        identifier: `SWH-${i}`,
        taskType: "test",
        agentId: "agent-a",
        agentName: "Alice",
        status: "done",
        priority: "high",
        createdAt: "2026-03-17T00:00:00Z",
        completedAt: "2026-03-17T02:00:00Z",
        durationMinutes: 120,
      });
    }
    for (let i = 30; i < 45; i++) {
      outcomes.push({
        taskId: `t-${i}`,
        identifier: `SWH-${i}`,
        taskType: "test",
        agentId: "agent-b",
        agentName: "Bob",
        status: "done",
        priority: "high",
        createdAt: "2026-03-17T00:00:00Z",
        completedAt: "2026-03-17T02:00:00Z",
        durationMinutes: 120,
      });
    }

    const stats: RoutingStats = {
      lastCollected: "2026-03-17T00:00:00Z",
      outcomes,
      perAgent: {
        "agent-a": {
          totalTasks: 30,
          completed: 30,
          blocked: 0,
          successRate: 100,
          byTaskType: { test: 30, implementation: 0, research: 0, review: 0, config: 0, infrastructure: 0, documentation: 0, decomposition: 0, other: 0 },
        },
        "agent-b": {
          totalTasks: 15,
          completed: 15,
          blocked: 0,
          successRate: 100,
          byTaskType: { test: 15, implementation: 0, research: 0, review: 0, config: 0, infrastructure: 0, documentation: 0, decomposition: 0, other: 0 },
        },
      },
      perTaskType: {
        test: {
          total: 45,
          successRate: 100,
          bestAgentId: "agent-a",
          agents: { "agent-a": 30, "agent-b": 15 },
        },
        implementation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        research: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        review: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        config: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        infrastructure: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        documentation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        decomposition: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        other: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
      },
    };

    const result = bestAgentForTaskType(stats, "test"); // No minSamples arg

    expect(result).toHaveLength(1);
    expect(result[0].agentId).toBe("agent-a");
  });

  it("handles ties in success rate", () => {
    const stats: RoutingStats = {
      lastCollected: "2026-03-17T00:00:00Z",
      outcomes: [
        {
          taskId: "t1",
          identifier: "SWH-1",
          taskType: "config",
          agentId: "agent-a",
          agentName: "Alice",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
        {
          taskId: "t2",
          identifier: "SWH-2",
          taskType: "config",
          agentId: "agent-a",
          agentName: "Alice",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
        {
          taskId: "t3",
          identifier: "SWH-3",
          taskType: "config",
          agentId: "agent-b",
          agentName: "Bob",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
        {
          taskId: "t4",
          identifier: "SWH-4",
          taskType: "config",
          agentId: "agent-b",
          agentName: "Bob",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
      ],
      perAgent: {
        "agent-a": {
          totalTasks: 2,
          completed: 2,
          blocked: 0,
          successRate: 100,
          byTaskType: { config: 2, implementation: 0, research: 0, review: 0, test: 0, infrastructure: 0, documentation: 0, decomposition: 0, other: 0 },
        },
        "agent-b": {
          totalTasks: 2,
          completed: 2,
          blocked: 0,
          successRate: 100,
          byTaskType: { config: 2, implementation: 0, research: 0, review: 0, test: 0, infrastructure: 0, documentation: 0, decomposition: 0, other: 0 },
        },
      },
      perTaskType: {
        config: {
          total: 4,
          successRate: 100,
          bestAgentId: "agent-a",
          agents: { "agent-a": 2, "agent-b": 2 },
        },
        implementation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        research: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        review: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        test: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        infrastructure: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        documentation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        decomposition: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        other: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
      },
    };

    const result = bestAgentForTaskType(stats, "config", 2);

    expect(result).toHaveLength(2);
    // Both have same success rate, order depends on sort stability
    expect(result.every((r) => r.successRate === 100)).toBe(true);
  });
});

describe("allAgentProfiles", () => {
  it("returns all agents with their profiles", () => {
    const stats: RoutingStats = {
      lastCollected: "2026-03-17T00:00:00Z",
      outcomes: [
        {
          taskId: "t1",
          identifier: "SWH-1",
          taskType: "implementation",
          agentId: "agent-a",
          agentName: "Alice",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
        {
          taskId: "t2",
          identifier: "SWH-2",
          taskType: "research",
          agentId: "agent-b",
          agentName: "Bob",
          status: "blocked",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
      ],
      perAgent: {
        "agent-a": {
          totalTasks: 1,
          completed: 1,
          blocked: 0,
          successRate: 100,
          byTaskType: { implementation: 1, research: 0, review: 0, config: 0, test: 0, infrastructure: 0, documentation: 0, decomposition: 0, other: 0 },
        },
        "agent-b": {
          totalTasks: 1,
          completed: 0,
          blocked: 1,
          successRate: 0,
          byTaskType: { implementation: 0, research: 1, review: 0, config: 0, test: 0, infrastructure: 0, documentation: 0, decomposition: 0, other: 0 },
        },
      },
      perTaskType: {
        implementation: {
          total: 1,
          successRate: 100,
          bestAgentId: "agent-a",
          agents: { "agent-a": 1 },
        },
        research: {
          total: 1,
          successRate: 0,
          bestAgentId: null,
          agents: { "agent-b": 1 },
        },
        review: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        config: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        test: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        infrastructure: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        documentation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        decomposition: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        other: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
      },
    };

    const profiles = allAgentProfiles(stats);

    expect(profiles).toHaveLength(2);
    expect(profiles[0]).toEqual({
      agentId: "agent-a",
      agentName: "Alice",
      totalTasks: 1,
      completed: 1,
      blocked: 0,
      successRate: 100,
    });
    expect(profiles[1]).toEqual({
      agentId: "agent-b",
      agentName: "Bob",
      totalTasks: 1,
      completed: 0,
      blocked: 1,
      successRate: 0,
    });
  });

  it("sorts profiles by success rate descending", () => {
    const stats: RoutingStats = {
      lastCollected: "2026-03-17T00:00:00Z",
      outcomes: [
        {
          taskId: "t1",
          identifier: "SWH-1",
          taskType: "test",
          agentId: "agent-c",
          agentName: "Charlie",
          status: "done",
          priority: "high",
          createdAt: "2026-03-17T00:00:00Z",
          completedAt: "2026-03-17T02:00:00Z",
          durationMinutes: 120,
        },
      ],
      perAgent: {
        "agent-a": {
          totalTasks: 10,
          completed: 5,
          blocked: 5,
          successRate: 50,
          byTaskType: { test: 10, implementation: 0, research: 0, review: 0, config: 0, infrastructure: 0, documentation: 0, decomposition: 0, other: 0 },
        },
        "agent-b": {
          totalTasks: 10,
          completed: 8,
          blocked: 2,
          successRate: 80,
          byTaskType: { test: 10, implementation: 0, research: 0, review: 0, config: 0, infrastructure: 0, documentation: 0, decomposition: 0, other: 0 },
        },
        "agent-c": {
          totalTasks: 1,
          completed: 1,
          blocked: 0,
          successRate: 100,
          byTaskType: { test: 1, implementation: 0, research: 0, review: 0, config: 0, infrastructure: 0, documentation: 0, decomposition: 0, other: 0 },
        },
      },
      perTaskType: {
        test: {
          total: 21,
          successRate: 76,
          bestAgentId: "agent-c",
          agents: { "agent-a": 10, "agent-b": 10, "agent-c": 1 },
        },
        implementation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        research: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        review: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        config: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        infrastructure: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        documentation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        decomposition: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        other: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
      },
    };

    const profiles = allAgentProfiles(stats);

    expect(profiles).toHaveLength(3);
    expect(profiles[0].agentId).toBe("agent-c"); // 100%
    expect(profiles[1].agentId).toBe("agent-b"); // 80%
    expect(profiles[2].agentId).toBe("agent-a"); // 50%
  });

  it("returns empty array for empty stats", () => {
    const stats: RoutingStats = {
      lastCollected: "2026-03-17T00:00:00Z",
      outcomes: [],
      perAgent: {},
      perTaskType: {
        implementation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        research: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        review: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        config: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        test: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        infrastructure: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        documentation: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        decomposition: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
        other: { total: 0, successRate: 0, bestAgentId: null, agents: {} },
      },
    };

    const profiles = allAgentProfiles(stats);

    expect(profiles).toHaveLength(0);
  });
});
