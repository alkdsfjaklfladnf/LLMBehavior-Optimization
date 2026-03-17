import { classifyTaskType } from "../../src/routing/classifier";

describe("classifyTaskType", () => {
  it("classifies implementation tasks", () => {
    expect(classifyTaskType("implement login flow", "")).toBe("implementation");
    expect(classifyTaskType("build the auth module", "")).toBe("implementation");
    expect(classifyTaskType("create new endpoint", "")).toBe("implementation");
    expect(classifyTaskType("add caching layer", "")).toBe("implementation");
    expect(classifyTaskType("wire up the modules", "")).toBe("implementation");
    expect(classifyTaskType("integrate payment SDK", "")).toBe("implementation");
  });

  it("classifies research tasks", () => {
    expect(classifyTaskType("research vector DB options", "")).toBe("research");
    expect(classifyTaskType("investigate memory leak", "")).toBe("research");
    expect(classifyTaskType("analyze performance metrics", "")).toBe("research");
    expect(classifyTaskType("explore new AI models", "")).toBe("research");
    expect(classifyTaskType("scan for vulnerabilities", "")).toBe("research");
  });

  it("classifies review tasks", () => {
    expect(classifyTaskType("review PR #42", "")).toBe("review");
    expect(classifyTaskType("audit security config", "")).toBe("review");
    expect(classifyTaskType("check database logs", "")).toBe("review");
    expect(classifyTaskType("verify API response format", "")).toBe("review");
  });

  it("classifies config tasks", () => {
    expect(classifyTaskType("config update for prod", "")).toBe("config");
    expect(classifyTaskType("setup the environment", "")).toBe("config");
    expect(classifyTaskType("update agents config", "")).toBe("config");
    expect(classifyTaskType("napkin update", "")).toBe("config");
  });

  it("classifies test tasks", () => {
    expect(classifyTaskType("write test coverage", "")).toBe("test");
    expect(classifyTaskType("add spec for auth module", "")).toBe("test");
    expect(classifyTaskType("increase jest coverage", "")).toBe("test");
  });

  it("classifies infrastructure tasks", () => {
    expect(classifyTaskType("CI fix for Node 20", "")).toBe("infrastructure");
    expect(classifyTaskType("deploy to production", "")).toBe("infrastructure");
    expect(classifyTaskType("build system update", "")).toBe("infrastructure");
    expect(classifyTaskType("pipeline migration", "")).toBe("infrastructure");
  });

  it("classifies documentation tasks", () => {
    expect(classifyTaskType("update readme", "")).toBe("documentation");
    expect(classifyTaskType("write AGENTS.md", "")).toBe("documentation");
    expect(classifyTaskType("doc improvements", "")).toBe("documentation");
  });

  it("classifies decomposition tasks", () => {
    expect(classifyTaskType("decompose epic into subtasks", "")).toBe("decomposition");
    expect(classifyTaskType("break down milestone", "")).toBe("decomposition");
    expect(classifyTaskType("plan Q2 roadmap", "")).toBe("decomposition");
    expect(classifyTaskType("create subtask for auth", "")).toBe("decomposition");
  });

  it("falls back to other for unknown tasks", () => {
    expect(classifyTaskType("fix the thing", "")).toBe("other");
    expect(classifyTaskType("miscellaneous update", "")).toBe("other");
    expect(classifyTaskType("", "")).toBe("other");
  });

  it("matches on description when title has no keywords", () => {
    expect(classifyTaskType("SWH-99 task", "Please implement the new feature")).toBe(
      "implementation"
    );
  });

  it("is case-insensitive", () => {
    expect(classifyTaskType("IMPLEMENT the module", "")).toBe("implementation");
    expect(classifyTaskType("RESEARCH options", "")).toBe("research");
  });
});
