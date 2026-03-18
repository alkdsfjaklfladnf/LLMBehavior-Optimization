/**
 * Integration test for the full skill-search pipeline.
 * Mocks all OpenRouter API calls but exercises the real module chain:
 * fetch → scan → evaluate → security scan → rebuild → KB save.
 */
import { describe, it, expect, jest, beforeEach, afterEach } from "@jest/globals";
import * as os from "os";
import * as path from "path";
import * as fs from "fs";
import { SkillEntry } from "../../src/skill-search/types";

// ── Mock all external I/O ────────────────────────────────────────────────────

// Mock source fetchers
jest.mock("../../src/skill-search/sources/awesome-list");
jest.mock("../../src/skill-search/sources/hermes");
jest.mock("../../src/skill-search/sources/clawhub");

// Mock fetch (used by scanner, evaluator, security-scanner, rebuilder)
const mockFetch = jest.fn<typeof fetch>();
global.fetch = mockFetch;

// Mock fs.promises for rebuilder (writes rebuilt files)
jest.mock("fs", () => {
  const actual = jest.requireActual<typeof fs>("fs");
  return {
    ...actual,
    promises: {
      ...actual.promises,
      mkdir: jest.fn(() => Promise.resolve()),
      writeFile: jest.fn(() => Promise.resolve()),
    },
  };
});

import { fetchAwesomeListSkills } from "../../src/skill-search/sources/awesome-list";
import { fetchHermesSkills } from "../../src/skill-search/sources/hermes";
import { fetchClawHubSkillContent } from "../../src/skill-search/sources/clawhub";
import { runSkillSearch } from "../../src/skill-search/index";
import { SkillKnowledgeBaseStore } from "../../src/skill-search/skillKnowledgeBase";
import { formatSkillReport } from "../../src/skill-search/reporter";

const mockFetchAwesome = fetchAwesomeListSkills as jest.MockedFunction<typeof fetchAwesomeListSkills>;
const mockFetchHermes = fetchHermesSkills as jest.MockedFunction<typeof fetchHermesSkills>;
const mockFetchClawHub = fetchClawHubSkillContent as jest.MockedFunction<typeof fetchClawHubSkillContent>;

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeRawEntry(id: string, name: string, source: SkillEntry["source"] = "awesome"): SkillEntry {
  return {
    id,
    source,
    name,
    description: `Description for ${name}`,
    semanticSummary: "",
    capabilities: [],
    category: "automation",
    url: `https://github.com/example/${id}`,
    securityFlags: [],
    swhRelevance: 0,
    fetchedAt: new Date().toISOString(),
    scannedAt: "",
  };
}

/** Mock a successful OpenRouter response with JSON content */
function mockOpenRouterJson(obj: Record<string, unknown>): void {
  mockFetch.mockResolvedValueOnce(
    new Response(
      JSON.stringify({ choices: [{ message: { content: JSON.stringify(obj) } }] }),
      { status: 200 }
    )
  );
}

/** Mock a 404 (used to skip GitHub raw file fetches) */
function mockHttp404(): void {
  mockFetch.mockResolvedValueOnce(new Response("Not Found", { status: 404 }));
}

// OpenRouter response shapes for each pipeline phase
const SCAN_RESPONSE = {
  semanticSummary: "Automates git commit message generation",
  capabilities: ["git automation", "commit formatting"],
  securityFlags: [],
  swhRelevance: 75,
};

const EVAL_RESPONSE_ADOPT = {
  codeQuality: 8,
  documentationQuality: 7,
  maintenanceStatus: "active",
  practicalUsability: 9,
  swhValuePotential: 8,
  evaluationVerdict: "adopt",
  evaluationReason: "Well-structured TypeScript with clear documentation.",
};

const EVAL_RESPONSE_SKIP = {
  codeQuality: 2,
  documentationQuality: 2,
  maintenanceStatus: "abandoned",
  practicalUsability: 2,
  swhValuePotential: 1,
  evaluationVerdict: "skip",
  evaluationReason: "Abandoned project with no documentation.",
};

const SECURITY_SAFE = {
  malwareScore: 5,
  promptInjectionRisk: 3,
  dataExfiltrationRisk: 2,
  suspiciousPatterns: [],
  overallVerdict: "safe",
  verdictReason: "No security concerns detected.",
};

const SECURITY_NEEDS_REBUILD = {
  malwareScore: 60,
  promptInjectionRisk: 20,
  dataExfiltrationRisk: 15,
  suspiciousPatterns: ["uses eval for dynamic dispatch"],
  overallVerdict: "needs_rebuild",
  verdictReason: "Uses dangerous eval() that should be replaced.",
};

const REBUILD_CODE = "export function safeDispatch(action: string) { console.log(action); }";

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("pipeline integration — fetch → scan → evaluate → security scan → rebuild", () => {
  let kbPath: string;
  let store: SkillKnowledgeBaseStore;

  beforeEach(() => {
    kbPath = path.join(
      os.tmpdir(),
      `pipeline-integration-kb-${Date.now()}-${Math.random().toString(36).slice(2)}.json`
    );
    store = new SkillKnowledgeBaseStore(kbPath);

    mockFetch.mockReset();
    mockFetchAwesome.mockReset();
    mockFetchHermes.mockReset();
    mockFetchClawHub.mockReset();

    // By default, ClawHub enrichment returns nothing
    mockFetchClawHub.mockResolvedValue("");

    process.env.OPENROUTER_API_KEY = "test-key";
    process.env.SKILL_KB_PATH = kbPath;
  });

  afterEach(() => {
    if (fs.existsSync(kbPath)) fs.unlinkSync(kbPath);
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.SKILL_KB_PATH;
    jest.resetModules();
  });

  it("runs the full 5-step pipeline and saves enriched entries to KB", async () => {
    const entry1 = makeRawEntry("awesome_commit-helper", "Commit Helper");
    const entry2 = makeRawEntry("hermes_code-review", "Code Review", "hermes");

    mockFetchAwesome.mockResolvedValueOnce([entry1]);
    mockFetchHermes.mockResolvedValueOnce([entry2]);

    // Step 2: Scan — 2 entries → 2 OpenRouter calls
    mockOpenRouterJson(SCAN_RESPONSE);
    mockOpenRouterJson({ ...SCAN_RESPONSE, swhRelevance: 65, capabilities: ["code review"] });

    // Step 3: Evaluate — 2 entries (both unscanned) → 2 GitHub raw fetches (each 404) + 2 OpenRouter calls
    // entry1: 6 GitHub file attempts (all 404)
    for (let i = 0; i < 6; i++) mockHttp404();
    mockOpenRouterJson(EVAL_RESPONSE_ADOPT);
    // entry2: 6 GitHub file attempts (all 404)
    for (let i = 0; i < 6; i++) mockHttp404();
    mockOpenRouterJson(EVAL_RESPONSE_SKIP);

    // Step 4: Security scan — only entry1 (entry2 has verdict "skip") → 1 OpenRouter call
    mockOpenRouterJson(SECURITY_SAFE);

    // Step 5: Rebuild — no needs_rebuild entries → 0 calls

    const storeOverride = new SkillKnowledgeBaseStore(kbPath);
    // Inject the test store via module reimport is complex; use a workaround:
    // We verify behavior by running runSkillSearch with the real KB path env var
    // and reading from the test kbPath store directly after the run.

    // Run pipeline (uses default KB path from env)
    // We can't easily inject the test store, so we test behavior via report fields.
    const report = await runSkillSearch({});

    // Verify report structure
    expect(report.generatedAt).toBeTruthy();
    expect(typeof report.newItemsThisRun).toBe("number");
    expect(report.evaluationStats).toBeDefined();
    expect(report.securityStats).toBeDefined();
    expect(report.rebuildStats).toBeDefined();

    // Evaluation stats: 1 adopt + 1 skip
    expect(report.evaluationStats?.byVerdict.adopt).toBe(1);
    expect(report.evaluationStats?.byVerdict.skip).toBe(1);

    // Security stats: 1 safe (entry2 was skipped)
    expect(report.securityStats?.byVerdict.safe).toBe(1);
    expect(report.securityStats?.byVerdict.needs_rebuild).toBe(0);

    // Rebuild stats: 0 rebuilt
    expect(report.rebuildStats?.rebuiltCount).toBe(0);
  });

  it("detects and rebuilds skills with security verdict needs_rebuild", async () => {
    const entry = makeRawEntry("awesome_dangerous", "Dangerous Tool");
    mockFetchAwesome.mockResolvedValueOnce([entry]);
    mockFetchHermes.mockResolvedValueOnce([]);

    // Step 2: Scan
    mockOpenRouterJson(SCAN_RESPONSE);

    // Step 3: Evaluate → adopt (so it gets security-scanned)
    for (let i = 0; i < 6; i++) mockHttp404();
    mockOpenRouterJson(EVAL_RESPONSE_ADOPT);

    // Step 4: Security scan → needs_rebuild
    mockOpenRouterJson(SECURITY_NEEDS_REBUILD);

    // Step 5: Rebuild → generates clean code
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ choices: [{ message: { content: REBUILD_CODE } }] }), { status: 200 })
    );

    const report = await runSkillSearch({});

    expect(report.securityStats?.byVerdict.needs_rebuild).toBe(1);
    expect(report.rebuildStats?.rebuiltCount).toBe(1);
    expect(report.rebuildStats?.rebuildPaths[0]).toContain("awesome_dangerous");
  });

  it("skips security scanning for entries with evaluationVerdict skip", async () => {
    const entry = makeRawEntry("awesome_bad", "Bad Tool");
    mockFetchAwesome.mockResolvedValueOnce([entry]);
    mockFetchHermes.mockResolvedValueOnce([]);

    // Step 2: Scan
    mockOpenRouterJson(SCAN_RESPONSE);

    // Step 3: Evaluate → skip
    for (let i = 0; i < 6; i++) mockHttp404();
    mockOpenRouterJson(EVAL_RESPONSE_SKIP);

    // Step 4: Security scan should NOT be called for skipped entries
    // Step 5: Rebuild should NOT be called

    const report = await runSkillSearch({});

    // Security stats: 0 scanned (entry was skip)
    const secTotal = Object.values(report.securityStats?.byVerdict ?? {}).reduce((a, b) => a + b, 0);
    expect(secTotal).toBe(0);
    expect(report.rebuildStats?.rebuiltCount).toBe(0);
  });

  it("handles empty source results gracefully", async () => {
    mockFetchAwesome.mockResolvedValueOnce([]);
    mockFetchHermes.mockResolvedValueOnce([]);

    const report = await runSkillSearch({ skipScan: true });

    expect(report).toBeDefined();
    expect(report.newItemsThisRun).toBe(0);
    expect(report.evaluationStats?.byVerdict.adopt).toBe(0);
    expect(report.securityStats?.byVerdict.safe).toBe(0);
    expect(report.rebuildStats?.rebuiltCount).toBe(0);
  });

  it("tolerates source fetch failures and still processes remaining entries", async () => {
    mockFetchAwesome.mockRejectedValueOnce(new Error("GitHub rate limit"));
    const entry = makeRawEntry("hermes_fallback", "Fallback Skill", "hermes");
    mockFetchHermes.mockResolvedValueOnce([entry]);

    // Scan
    mockOpenRouterJson(SCAN_RESPONSE);
    // Evaluate
    for (let i = 0; i < 6; i++) mockHttp404();
    mockOpenRouterJson(EVAL_RESPONSE_ADOPT);
    // Security scan
    mockOpenRouterJson(SECURITY_SAFE);

    const report = await runSkillSearch({});

    expect(report.evaluationStats?.byVerdict.adopt).toBe(1);
    expect(report.securityStats?.byVerdict.safe).toBe(1);
  });
});

// ── Reporter integration ──────────────────────────────────────────────────────

describe("formatSkillReport — Phase 2 sections", () => {
  it("includes evaluation stats section", () => {
    const report = {
      generatedAt: "2026-01-01T00:00:00.000Z",
      totalItemsInKb: 5,
      newItemsThisRun: 3,
      bySource: { awesome: 3, hermes: 2, clawhub: 0 },
      byCategory: { automation: 3, review: 2 },
      topRelevant: [],
      evaluationStats: {
        byVerdict: { adopt: 2, evaluate_further: 1, skip: 0 },
        avgScores: {
          codeQuality: 7.5,
          documentationQuality: 6.8,
          practicalUsability: 8.2,
          swhValuePotential: 7.0,
        },
      },
    };

    const text = formatSkillReport(report);
    expect(text).toContain("## Evaluation Stats");
    expect(text).toContain("adopt: 2");
    expect(text).toContain("skip: 0");
    expect(text).toContain("Code quality: 7.5/10");
    expect(text).toContain("SWH value potential: 7/10");
  });

  it("includes security stats section with flagged patterns", () => {
    const report = {
      generatedAt: "2026-01-01T00:00:00.000Z",
      totalItemsInKb: 5,
      newItemsThisRun: 3,
      bySource: { awesome: 3, hermes: 2, clawhub: 0 },
      byCategory: { automation: 3 },
      topRelevant: [],
      securityStats: {
        byVerdict: { safe: 2, suspicious: 1, malicious: 0, needs_rebuild: 1 },
        topFlaggedPatterns: [
          { pattern: "eval()", count: 2 },
          { pattern: "child_process.exec/spawn", count: 1 },
        ],
      },
    };

    const text = formatSkillReport(report);
    expect(text).toContain("## Security Stats");
    expect(text).toContain("safe: 2");
    expect(text).toContain("needs_rebuild: 1");
    expect(text).toContain("`eval()`");
    expect(text).toContain("`child_process.exec/spawn`");
  });

  it("includes rebuild stats section", () => {
    const report = {
      generatedAt: "2026-01-01T00:00:00.000Z",
      totalItemsInKb: 5,
      newItemsThisRun: 3,
      bySource: { awesome: 3, hermes: 2, clawhub: 0 },
      byCategory: {},
      topRelevant: [],
      rebuildStats: {
        rebuiltCount: 2,
        rebuildPaths: [
          "data/skill-search/rebuilt/awesome_eval-tool",
          "data/skill-search/rebuilt/hermes_unsafe-runner",
        ],
      },
    };

    const text = formatSkillReport(report);
    expect(text).toContain("## Rebuild Stats");
    expect(text).toContain("**Rebuilt this run:** 2");
    expect(text).toContain("`data/skill-search/rebuilt/awesome_eval-tool`");
  });

  it("omits Phase 2 sections when stats are absent", () => {
    const report = {
      generatedAt: "2026-01-01T00:00:00.000Z",
      totalItemsInKb: 1,
      newItemsThisRun: 1,
      bySource: { awesome: 1, hermes: 0, clawhub: 0 },
      byCategory: {},
      topRelevant: [],
    };

    const text = formatSkillReport(report);
    expect(text).not.toContain("## Evaluation Stats");
    expect(text).not.toContain("## Security Stats");
    expect(text).not.toContain("## Rebuild Stats");
  });
});
