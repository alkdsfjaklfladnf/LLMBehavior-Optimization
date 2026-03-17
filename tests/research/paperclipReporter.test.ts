import {
  reportResearchResults,
  formatDigestComment,
  formatHighConvictionIssue,
  ReporterConfig,
} from "../../src/research/paperclipReporter";
import { ResearchItem, ResearchReport, DeepAnalysis } from "../../src/research/types";

// Mock global fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

const makeDeepAnalysis = (overrides: Partial<DeepAnalysis> = {}): DeepAnalysis => ({
  digest: "Significant finding for SWH.",
  technicalBreakdown: "Novel attention mechanism.",
  workflowIntegration: "Integrates with Paperclip pipeline.",
  nativeImprovement: "Can be adapted for our agents.",
  competitiveAnalysis: "Ahead of competition.",
  conviction: 95,
  ...overrides,
});

const makeItem = (overrides: Partial<ResearchItem> = {}): ResearchItem => ({
  id: "item-1",
  source: "arxiv",
  title: "Novel LLM Architecture",
  summary: "A breakthrough in LLM efficiency.",
  url: "https://arxiv.org/abs/test",
  authors: ["Author A"],
  publishedAt: "2026-03-01",
  category: "new_model",
  tags: ["llm"],
  flaggedForOps: true,
  relevanceScore: 92,
  fetchedAt: "2026-03-01T00:00:00Z",
  deepAnalysis: makeDeepAnalysis(),
  ...overrides,
});

const makeReport = (overrides: Partial<ResearchReport> = {}): ResearchReport => ({
  generatedAt: "2026-03-17T00:00:00Z",
  totalItemsInKb: 50,
  newItemsThisRun: 10,
  byCategory: {
    new_model: 5,
    training_technique: 2,
    tool_release: 1,
    industry_move: 1,
    regulatory_change: 0,
    other: 1,
    skill_tool: 0,
    prompt_technique: 0,
    workflow_automation: 0,
    cost_optimization: 0,
    competitive_intel: 0,
    monetization_opportunity: 0,
  },
  bySource: {
    huggingface_papers: 3,
    arxiv: 4,
    twitter: 1,
    twitter_profiles: 0,
    websearch: 1,
    youtube: 0,
    hackernews: 1,
    reddit: 0,
  },
  flaggedForOps: [],
  topItems: [],
  highConvictionItems: [makeItem()],
  analyzedCount: 5,
  rejectedCount: 4,
  ...overrides,
});

const makeConfig = (overrides: Partial<ReporterConfig> = {}): ReporterConfig => ({
  apiUrl: "http://localhost:3100",
  apiKey: "test-api-key",
  companyId: "company-123",
  digestIssueId: "issue-456",
  ...overrides,
});

const mockJsonResponse = (data: unknown, ok = true, status = 200) => ({
  ok,
  status,
  json: jest.fn().mockResolvedValue(data),
  text: jest.fn().mockResolvedValue(JSON.stringify(data)),
});

describe("paperclipReporter", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("formatDigestComment", () => {
    it("includes header and stats table", () => {
      const report = makeReport();
      const result = formatDigestComment(report);

      expect(result).toContain("## AI Research Digest");
      expect(result).toContain("Generated: 2026-03-17T00:00:00Z");
      expect(result).toContain("New items this run");
      expect(result).toContain("10");
      expect(result).toContain("High conviction");
      expect(result).toContain("1");
    });

    it("includes by-source and by-category sections", () => {
      const report = makeReport();
      const result = formatDigestComment(report);

      expect(result).toContain("### By Source");
      expect(result).toContain("arxiv");
      expect(result).toContain("### By Category");
      expect(result).toContain("new_model");
    });

    it("includes gold items section when highConvictionItems present", () => {
      const report = makeReport();
      const result = formatDigestComment(report);

      expect(result).toContain("### Gold Items (1)");
      expect(result).toContain("Novel LLM Architecture");
      expect(result).toContain("**Conviction:** 95");
      expect(result).toContain("Significant finding for SWH.");
    });

    it("omits gold items section when no highConvictionItems", () => {
      const report = makeReport({ highConvictionItems: [] });
      const result = formatDigestComment(report);

      expect(result).not.toContain("Gold Items");
    });
  });

  describe("formatHighConvictionIssue", () => {
    it("formats all 5 analysis sections", () => {
      const item = makeItem();
      const result = formatHighConvictionIssue(item);

      expect(result).toContain("### 1. Digest");
      expect(result).toContain("### 2. Technical Breakdown");
      expect(result).toContain("### 3. Workflow Integration");
      expect(result).toContain("### 4. Native Improvement");
      expect(result).toContain("### 5. Competitive Analysis");
    });

    it("includes item metadata", () => {
      const item = makeItem();
      const result = formatHighConvictionIssue(item);

      expect(result).toContain("Novel LLM Architecture");
      expect(result).toContain("arxiv");
      expect(result).toContain("new_model");
      expect(result).toContain("https://arxiv.org/abs/test");
      expect(result).toContain("**Conviction:** 95");
    });

    it("includes deep analysis content", () => {
      const item = makeItem();
      const result = formatHighConvictionIssue(item);

      expect(result).toContain("Significant finding for SWH.");
      expect(result).toContain("Novel attention mechanism.");
      expect(result).toContain("Integrates with Paperclip pipeline.");
    });
  });

  describe("reportResearchResults", () => {
    it("posts digest comment to correct URL", async () => {
      const config = makeConfig();
      mockFetch
        .mockResolvedValueOnce(mockJsonResponse({ id: "comment-abc" }))
        .mockResolvedValueOnce(mockJsonResponse({ id: "issue-xyz" }));

      await reportResearchResults(makeReport(), config);

      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:3100/api/issues/issue-456/comments",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "Content-Type": "application/json",
            Authorization: "Bearer test-api-key",
          }),
        })
      );
    });

    it("posts digest comment with formatted markdown body", async () => {
      const config = makeConfig();
      mockFetch
        .mockResolvedValueOnce(mockJsonResponse({ id: "comment-abc" }))
        .mockResolvedValueOnce(mockJsonResponse({ id: "issue-xyz" }));

      const report = makeReport();
      await reportResearchResults(report, config);

      const [, digestCallOptions] = mockFetch.mock.calls[0];
      const body = JSON.parse(digestCallOptions.body as string);
      expect(body.body).toContain("## AI Research Digest");
    });

    it("spawns one child issue per highConvictionItem", async () => {
      const config = makeConfig();
      const report = makeReport({
        highConvictionItems: [
          makeItem({ id: "item-1", title: "Item One" }),
          makeItem({ id: "item-2", title: "Item Two" }),
        ],
      });

      mockFetch
        .mockResolvedValueOnce(mockJsonResponse({ id: "comment-abc" }))
        .mockResolvedValueOnce(mockJsonResponse({ id: "issue-1" }))
        .mockResolvedValueOnce(mockJsonResponse({ id: "issue-2" }));

      const summary = await reportResearchResults(report, config);

      expect(mockFetch).toHaveBeenCalledTimes(3); // 1 digest + 2 issues
      expect(summary.createdIssueIds).toEqual(["issue-1", "issue-2"]);
    });

    it("creates child issues with correct fields", async () => {
      const config = makeConfig({ projectId: "proj-1", goalId: "goal-1" });
      mockFetch
        .mockResolvedValueOnce(mockJsonResponse({ id: "comment-abc" }))
        .mockResolvedValueOnce(mockJsonResponse({ id: "issue-xyz" }));

      await reportResearchResults(makeReport(), config);

      const [issueUrl, issueOptions] = mockFetch.mock.calls[1];
      expect(issueUrl).toBe("http://localhost:3100/api/companies/company-123/issues");
      const body = JSON.parse(issueOptions.body as string);
      expect(body.title).toBe("[Research] Novel LLM Architecture");
      expect(body.parentId).toBe("issue-456");
      expect(body.priority).toBe("high");
      expect(body.status).toBe("todo");
      expect(body.projectId).toBe("proj-1");
      expect(body.goalId).toBe("goal-1");
    });

    it("returns correct summary with comment and issue ids", async () => {
      const config = makeConfig();
      mockFetch
        .mockResolvedValueOnce(mockJsonResponse({ id: "comment-abc" }))
        .mockResolvedValueOnce(mockJsonResponse({ id: "issue-xyz" }));

      const summary = await reportResearchResults(makeReport(), config);

      expect(summary.digestCommentId).toBe("comment-abc");
      expect(summary.createdIssueIds).toEqual(["issue-xyz"]);
    });

    it("includes X-Paperclip-Run-Id header when runId provided", async () => {
      const config = makeConfig({ runId: "run-99" });
      mockFetch
        .mockResolvedValueOnce(mockJsonResponse({ id: "comment-abc" }))
        .mockResolvedValueOnce(mockJsonResponse({ id: "issue-xyz" }));

      await reportResearchResults(makeReport(), config);

      const [, options] = mockFetch.mock.calls[0];
      expect((options.headers as Record<string, string>)["X-Paperclip-Run-Id"]).toBe("run-99");
    });

    it("omits X-Paperclip-Run-Id header when runId not provided", async () => {
      const config = makeConfig();
      mockFetch
        .mockResolvedValueOnce(mockJsonResponse({ id: "comment-abc" }))
        .mockResolvedValueOnce(mockJsonResponse({ id: "issue-xyz" }));

      await reportResearchResults(makeReport(), config);

      const [, options] = mockFetch.mock.calls[0];
      expect((options.headers as Record<string, string>)["X-Paperclip-Run-Id"]).toBeUndefined();
    });

    it("handles no highConvictionItems — only posts digest", async () => {
      const config = makeConfig();
      const report = makeReport({ highConvictionItems: [] });
      mockFetch.mockResolvedValueOnce(mockJsonResponse({ id: "comment-abc" }));

      const summary = await reportResearchResults(report, config);

      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(summary.digestCommentId).toBe("comment-abc");
      expect(summary.createdIssueIds).toEqual([]);
    });

    it("throws on digest comment API error", async () => {
      const config = makeConfig();
      mockFetch.mockResolvedValueOnce(mockJsonResponse({ error: "Forbidden" }, false, 403));

      await expect(reportResearchResults(makeReport(), config)).rejects.toThrow(
        "Failed to post digest comment: 403"
      );
    });

    it("throws on child issue creation API error", async () => {
      const config = makeConfig();
      mockFetch
        .mockResolvedValueOnce(mockJsonResponse({ id: "comment-abc" }))
        .mockResolvedValueOnce(mockJsonResponse({ error: "Bad Request" }, false, 400));

      await expect(reportResearchResults(makeReport(), config)).rejects.toThrow(
        'Failed to create child issue for "Novel LLM Architecture": 400'
      );
    });
  });
});
