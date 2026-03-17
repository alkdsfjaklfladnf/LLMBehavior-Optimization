import { describe, it, expect, jest, beforeEach, afterEach } from "@jest/globals";
import { SkillEntry } from "../../src/skill-search/types";

// Must be hoisted before imports that use fetch
const mockFetch = jest.fn<typeof fetch>();
global.fetch = mockFetch;

import { scanSkillEntry, scanBatch } from "../../src/skill-search/scanner";

function makeEntry(overrides: Partial<SkillEntry> = {}): SkillEntry {
  return {
    id: "awesome_commit-helper",
    source: "awesome",
    name: "Commit Helper",
    description: "Writes conventional commit messages",
    semanticSummary: "",
    capabilities: [],
    category: "automation",
    url: "https://clawhub.ai/skills/commit-helper",
    securityFlags: [],
    swhRelevance: 0,
    fetchedAt: "2026-01-01T00:00:00.000Z",
    scannedAt: "",
    ...overrides,
  };
}

function mockOpenRouterSuccess(content: string): void {
  mockFetch.mockResolvedValueOnce(
    new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 })
  );
}

describe("scanSkillEntry", () => {
  const originalEnv = process.env.OPENROUTER_API_KEY;

  beforeEach(() => {
    process.env.OPENROUTER_API_KEY = "test-key";
    mockFetch.mockReset();
  });

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.OPENROUTER_API_KEY;
    } else {
      process.env.OPENROUTER_API_KEY = originalEnv;
    }
  });

  it("returns SkillEntry with scannedAt set and swhRelevance as number", async () => {
    mockOpenRouterSuccess(
      JSON.stringify({
        semanticSummary: "Automates git commit message generation",
        capabilities: ["git automation", "commit formatting", "conventional commits"],
        securityFlags: [],
        swhRelevance: 85,
      })
    );

    const entry = makeEntry();
    const result = await scanSkillEntry(entry);

    expect(result.scannedAt).toBeTruthy();
    expect(new Date(result.scannedAt).getTime()).toBeGreaterThan(0);
    expect(typeof result.swhRelevance).toBe("number");
    expect(result.swhRelevance).toBe(85);
    expect(result.semanticSummary).toBe("Automates git commit message generation");
    expect(result.capabilities).toEqual([
      "git automation",
      "commit formatting",
      "conventional commits",
    ]);
    expect(result.securityFlags).toEqual([]);
    // Original fields preserved
    expect(result.id).toBe(entry.id);
    expect(result.source).toBe(entry.source);
    expect(result.name).toBe(entry.name);
  });

  it("returns graceful fallback when API returns malformed JSON — no throw", async () => {
    mockOpenRouterSuccess("This is not valid JSON at all");

    const entry = makeEntry();
    // Should not throw
    const result = await scanSkillEntry(entry);

    expect(result.scannedAt).toBeTruthy();
    expect(typeof result.swhRelevance).toBe("number");
    expect(result.swhRelevance).toBe(0);
    expect(result.semanticSummary).toBe(entry.description);
    expect(result.capabilities).toEqual([]);
    expect(result.securityFlags).toEqual([]);
  });

  it("returns graceful fallback when API call fails — no throw", async () => {
    mockFetch.mockImplementationOnce(() => Promise.reject(new Error("Network error")));

    const entry = makeEntry();
    const result = await scanSkillEntry(entry);

    expect(result.scannedAt).toBeTruthy();
    expect(result.swhRelevance).toBe(0);
    expect(result.semanticSummary).toBe(entry.description);
  });

  it("returns graceful fallback when response is not ok — no throw", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response("Too Many Requests", { status: 429, statusText: "Too Many Requests" })
    );

    const entry = makeEntry();
    const result = await scanSkillEntry(entry);

    expect(result.scannedAt).toBeTruthy();
    expect(result.swhRelevance).toBe(0);
  });

  it("skips API call and returns fallback when no API key", async () => {
    delete process.env.OPENROUTER_API_KEY;
    const entry = makeEntry();
    const result = await scanSkillEntry(entry);

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.scannedAt).toBeTruthy();
    expect(result.swhRelevance).toBe(0);
  });

  it("uses provided apiKey over env var", async () => {
    mockOpenRouterSuccess(
      JSON.stringify({ semanticSummary: "Test", capabilities: [], securityFlags: [], swhRelevance: 42 })
    );

    const entry = makeEntry();
    const result = await scanSkillEntry(entry, { apiKey: "custom-key" });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const callArgs = mockFetch.mock.calls[0] as [string, RequestInit];
    expect((callArgs[1].headers as Record<string, string>)["Authorization"]).toBe("Bearer custom-key");
    expect(result.swhRelevance).toBe(42);
  });

  it("handles JSON wrapped in markdown code block", async () => {
    mockOpenRouterSuccess(
      "```json\n" +
        JSON.stringify({ semanticSummary: "Test skill", capabilities: ["testing"], securityFlags: [], swhRelevance: 60 }) +
        "\n```"
    );

    const entry = makeEntry();
    const result = await scanSkillEntry(entry);

    expect(result.semanticSummary).toBe("Test skill");
    expect(result.swhRelevance).toBe(60);
  });
});

describe("scanBatch", () => {
  beforeEach(() => {
    process.env.OPENROUTER_API_KEY = "test-key";
    mockFetch.mockReset();
  });

  afterEach(() => {
    delete process.env.OPENROUTER_API_KEY;
  });

  it("only scans entries with scannedAt === ''", async () => {
    const alreadyScanned = makeEntry({ id: "e1", scannedAt: "2026-01-01T00:00:00.000Z", swhRelevance: 70 });
    const unscanned = makeEntry({ id: "e2", scannedAt: "" });

    mockOpenRouterSuccess(JSON.stringify({ semanticSummary: "New", capabilities: [], securityFlags: [], swhRelevance: 50 }));

    const result = await scanBatch([alreadyScanned, unscanned]);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(result).toHaveLength(2);

    const scannedEntry = result.find((e) => e.id === "e2");
    expect(scannedEntry?.swhRelevance).toBe(50);
    expect(scannedEntry?.scannedAt).toBeTruthy();

    const preserved = result.find((e) => e.id === "e1");
    expect(preserved?.swhRelevance).toBe(70); // unchanged
  });

  it("respects batchSize limit", async () => {
    const entries = [
      makeEntry({ id: "e1", scannedAt: "" }),
      makeEntry({ id: "e2", scannedAt: "" }),
      makeEntry({ id: "e3", scannedAt: "" }),
    ];

    // Only 2 scans should happen (batchSize: 2)
    mockOpenRouterSuccess(JSON.stringify({ semanticSummary: "A", capabilities: [], securityFlags: [], swhRelevance: 10 }));
    mockOpenRouterSuccess(JSON.stringify({ semanticSummary: "B", capabilities: [], securityFlags: [], swhRelevance: 20 }));

    const result = await scanBatch(entries, { batchSize: 2 });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(result).toHaveLength(3);

    // Third entry should still have scannedAt === "" (not yet processed)
    const unprocessed = result.find((e) => e.id === "e3");
    expect(unprocessed?.scannedAt).toBe("");
  });

  it("returns empty array for empty input", async () => {
    const result = await scanBatch([]);
    expect(result).toEqual([]);
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
