// tests/research/index.test.ts

import { ResearchItem, DeepAnalysis } from "../../src/research/types";

// Mock all source fetchers
jest.mock("../../src/research/sources/huggingface", () => ({
  fetchHuggingFacePapers: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../src/research/sources/arxiv", () => ({
  fetchArxivPapers: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../src/research/sources/reddit", () => ({
  fetchReddit: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../src/research/sources/twitter", () => ({
  fetchTwitter: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../src/research/sources/hackernews", () => ({
  fetchHackerNews: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../src/research/sources/youtube", () => ({
  fetchYouTube: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../src/research/sources/websearch", () => ({
  fetchWebSearch: jest.fn().mockResolvedValue([]),
}));

// Mock KnowledgeBaseStore
const mockSave = jest.fn().mockReturnValue(0);
const mockLoad = jest.fn().mockReturnValue({ items: [], lastUpdated: new Date().toISOString() });
jest.mock("../../src/research/knowledgeBase", () => ({
  KnowledgeBaseStore: jest.fn().mockImplementation(() => ({
    save: mockSave,
    load: mockLoad,
  })),
}));

// Mock analyzeHighScoreItems to control deep analysis output
const mockAnalyzeHighScoreItems = jest.fn();
jest.mock("../../src/research/deepAnalysis", () => ({
  analyzeHighScoreItems: mockAnalyzeHighScoreItems,
}));

// Mock scoreRelevance to control which items are high-scoring
const mockScoreRelevance = jest.fn().mockReturnValue(0);
jest.mock("../../src/research/categorizer", () => ({
  ...jest.requireActual("../../src/research/categorizer"),
  scoreRelevance: mockScoreRelevance,
}));

// Import after mocks are set up
import { runResearch } from "../../src/research/index";
import { fetchHuggingFacePapers } from "../../src/research/sources/huggingface";
import { fetchArxivPapers } from "../../src/research/sources/arxiv";

const mockFetchHF = fetchHuggingFacePapers as jest.MockedFunction<typeof fetchHuggingFacePapers>;
const mockFetchArxiv = fetchArxivPapers as jest.MockedFunction<typeof fetchArxivPapers>;

const makeDeepAnalysis = (conviction = 95): DeepAnalysis => ({
  digest: "High conviction item",
  technicalBreakdown: "Technical details",
  workflowIntegration: "Fits Paperclip workflow",
  nativeImprovement: "Can be improved",
  competitiveAnalysis: "Competitive advantage exists",
  conviction,
});

const makeItem = (id: string, overrides: Partial<ResearchItem> = {}): ResearchItem => ({
  id,
  source: "huggingface_papers",
  title: `Test Item ${id}`,
  summary: "Test summary",
  url: `https://example.com/${id}`,
  authors: [],
  publishedAt: "2024-01-01T00:00:00Z",
  category: "new_model",
  tags: [],
  flaggedForOps: false,
  relevanceScore: 0,
  fetchedAt: "2024-01-01T00:00:00Z",
  ...overrides,
});

describe("runResearch integration", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSave.mockReturnValue(0);
    mockLoad.mockReturnValue({ items: [], lastUpdated: new Date().toISOString() });
    mockScoreRelevance.mockReturnValue(0);
    // Default: pass items through unchanged
    mockAnalyzeHighScoreItems.mockImplementation(async (items: ResearchItem[]) => items);
  });

  describe("Tier 1: relevance scoring", () => {
    it("calls scoreRelevance for every fetched item", async () => {
      const items = [makeItem("1"), makeItem("2"), makeItem("3")];
      mockFetchHF.mockResolvedValueOnce(items);
      mockAnalyzeHighScoreItems.mockResolvedValue(items);

      await runResearch({ silent: true });

      expect(mockScoreRelevance).toHaveBeenCalledTimes(3);
    });

    it("sets relevanceScore on each item from scoreRelevance return value", async () => {
      const items = [makeItem("1"), makeItem("2")];
      mockFetchHF.mockResolvedValueOnce(items);
      mockScoreRelevance.mockReturnValueOnce(60).mockReturnValueOnce(85);
      mockAnalyzeHighScoreItems.mockResolvedValue(items);

      await runResearch({ silent: true });

      expect(items[0].relevanceScore).toBe(60);
      expect(items[1].relevanceScore).toBe(85);
    });

    it("combines items from multiple sources for scoring", async () => {
      const hfItems = [makeItem("hf1")];
      const arxivItems = [makeItem("ax1"), makeItem("ax2")];
      mockFetchHF.mockResolvedValueOnce(hfItems);
      mockFetchArxiv.mockResolvedValueOnce(arxivItems);
      mockAnalyzeHighScoreItems.mockImplementation(async (items: ResearchItem[]) => items);

      await runResearch({ silent: true });

      // 3 total items scored
      expect(mockScoreRelevance).toHaveBeenCalledTimes(3);
    });
  });

  describe("Tier 2: deep analysis", () => {
    it("passes all fetched items to analyzeHighScoreItems", async () => {
      const items = [makeItem("1"), makeItem("2")];
      mockFetchHF.mockResolvedValueOnce(items);
      mockAnalyzeHighScoreItems.mockResolvedValue(items);

      await runResearch({ silent: true });

      expect(mockAnalyzeHighScoreItems).toHaveBeenCalledWith(items);
    });

    it("extracts highConvictionItems from items with deepAnalysis defined", async () => {
      const passedItem = makeItem("passed", { deepAnalysis: makeDeepAnalysis(95) });
      const rejectedItem = makeItem("rejected"); // no deepAnalysis

      mockFetchHF.mockResolvedValueOnce([makeItem("passed"), makeItem("rejected")]);
      mockAnalyzeHighScoreItems.mockResolvedValue([passedItem, rejectedItem]);

      const report = await runResearch({ silent: true });

      expect(report.highConvictionItems).toHaveLength(1);
      expect(report.highConvictionItems[0].id).toBe("passed");
    });

    it("computes analyzedCount from items with relevanceScore >= 80 after scoring", async () => {
      const items = [makeItem("1"), makeItem("2"), makeItem("3"), makeItem("4")];
      mockFetchHF.mockResolvedValueOnce(items);
      // Items 1 and 2 score >= 80; items 3 and 4 score < 80
      mockScoreRelevance
        .mockReturnValueOnce(85)
        .mockReturnValueOnce(90)
        .mockReturnValueOnce(60)
        .mockReturnValueOnce(30);
      mockAnalyzeHighScoreItems.mockResolvedValue(items);

      const report = await runResearch({ silent: true });

      expect(report.analyzedCount).toBe(2);
    });

    it("computes rejectedCount as analyzedCount minus highConvictionItems count", async () => {
      const items = [makeItem("1"), makeItem("2"), makeItem("3")];
      mockFetchHF.mockResolvedValueOnce(items);
      mockScoreRelevance.mockReturnValue(85); // all score >= 80 → analyzedCount = 3

      // 1 passed, 2 rejected
      mockAnalyzeHighScoreItems.mockResolvedValue([
        makeItem("1", { relevanceScore: 85, deepAnalysis: makeDeepAnalysis() }),
        makeItem("2", { relevanceScore: 85 }), // no deepAnalysis
        makeItem("3", { relevanceScore: 85 }), // no deepAnalysis
      ]);

      const report = await runResearch({ silent: true });

      expect(report.analyzedCount).toBe(3);
      expect(report.rejectedCount).toBe(2);
    });

    it("has zero analyzedCount and rejectedCount when no items score >= 80", async () => {
      const items = [makeItem("1"), makeItem("2")];
      mockFetchHF.mockResolvedValueOnce(items);
      mockScoreRelevance.mockReturnValue(50); // all below threshold
      mockAnalyzeHighScoreItems.mockResolvedValue(items);

      const report = await runResearch({ silent: true });

      expect(report.analyzedCount).toBe(0);
      expect(report.rejectedCount).toBe(0);
      expect(report.highConvictionItems).toHaveLength(0);
    });

    it("graceful degradation: items still appear when LLM unavailable (no deepAnalysis)", async () => {
      const items = [makeItem("1"), makeItem("2")];
      mockFetchHF.mockResolvedValueOnce(items);
      mockScoreRelevance.mockReturnValue(90); // both high-scoring

      // LLM unavailable — analyzeHighScoreItems returns items unchanged (no deepAnalysis)
      mockAnalyzeHighScoreItems.mockResolvedValue(items);

      const report = await runResearch({ silent: true });

      expect(report.highConvictionItems).toHaveLength(0);
      expect(report.analyzedCount).toBe(2);
      expect(report.rejectedCount).toBe(2);
    });
  });

  describe("report fields: flaggedForOps and topItems", () => {
    it("includes highConvictionItems in flaggedForOps", async () => {
      const convictionItem = makeItem("c1", { deepAnalysis: makeDeepAnalysis() });
      const regularFlagged = makeItem("f1", { flaggedForOps: true });

      mockFetchHF.mockResolvedValueOnce([makeItem("c1"), makeItem("f1")]);
      mockAnalyzeHighScoreItems.mockResolvedValue([convictionItem, regularFlagged]);

      const report = await runResearch({ silent: true });

      const ids = report.flaggedForOps.map((i) => i.id);
      expect(ids).toContain("c1");
      expect(ids).toContain("f1");
    });

    it("does not duplicate items in flaggedForOps when highConviction item is also flaggedForOps", async () => {
      // Item is both high-conviction AND flaggedForOps
      const item = makeItem("both", { flaggedForOps: true, deepAnalysis: makeDeepAnalysis() });

      mockFetchHF.mockResolvedValueOnce([makeItem("both")]);
      mockAnalyzeHighScoreItems.mockResolvedValue([item]);

      const report = await runResearch({ silent: true });

      const count = report.flaggedForOps.filter((i) => i.id === "both").length;
      expect(count).toBe(1);
    });

    it("places highConvictionItems at the front of topItems", async () => {
      const convictionItem = makeItem("conviction", { deepAnalysis: makeDeepAnalysis() });
      const regularItem1 = makeItem("regular1");
      const regularItem2 = makeItem("regular2");

      mockFetchHF.mockResolvedValueOnce([makeItem("conviction"), makeItem("regular1"), makeItem("regular2")]);
      mockAnalyzeHighScoreItems.mockResolvedValue([convictionItem, regularItem1, regularItem2]);

      const report = await runResearch({ silent: true });

      expect(report.topItems[0].id).toBe("conviction");
      expect(report.topItems).toHaveLength(3);
    });

    it("topItems is capped at 5", async () => {
      const items = Array.from({ length: 10 }, (_, i) => makeItem(`item${i}`));
      mockFetchHF.mockResolvedValueOnce(items);
      mockAnalyzeHighScoreItems.mockResolvedValue(items);

      const report = await runResearch({ silent: true });

      expect(report.topItems).toHaveLength(5);
    });

    it("flaggedForOps is capped at 10", async () => {
      const items = Array.from({ length: 15 }, (_, i) =>
        makeItem(`item${i}`, { flaggedForOps: true })
      );
      mockFetchHF.mockResolvedValueOnce(items);
      mockAnalyzeHighScoreItems.mockResolvedValue(items);

      const report = await runResearch({ silent: true });

      expect(report.flaggedForOps.length).toBeLessThanOrEqual(10);
    });
  });

  describe("backward compatibility", () => {
    it("report includes all pre-existing fields", async () => {
      mockAnalyzeHighScoreItems.mockResolvedValue([]);
      mockLoad.mockReturnValue({ items: [makeItem("kb1")], lastUpdated: "" });

      const report = await runResearch({ silent: true });

      expect(report).toHaveProperty("generatedAt");
      expect(report).toHaveProperty("totalItemsInKb");
      expect(report).toHaveProperty("newItemsThisRun");
      expect(report).toHaveProperty("byCategory");
      expect(report).toHaveProperty("bySource");
      expect(report).toHaveProperty("flaggedForOps");
      expect(report).toHaveProperty("topItems");
    });

    it("report includes new fields", async () => {
      mockAnalyzeHighScoreItems.mockResolvedValue([]);

      const report = await runResearch({ silent: true });

      expect(report).toHaveProperty("highConvictionItems");
      expect(report).toHaveProperty("analyzedCount");
      expect(report).toHaveProperty("rejectedCount");
    });

    it("totalItemsInKb reflects knowledge base count not just new items", async () => {
      const kbItems = [makeItem("old1"), makeItem("old2"), makeItem("old3")];
      mockLoad.mockReturnValue({ items: kbItems, lastUpdated: "" });
      mockAnalyzeHighScoreItems.mockResolvedValue([]);

      const report = await runResearch({ silent: true });

      expect(report.totalItemsInKb).toBe(3);
    });

    it("saves analyzed items (with deepAnalysis) to knowledge base", async () => {
      const rawItems = [makeItem("1"), makeItem("2")];
      const analyzedItems = [
        makeItem("1", { deepAnalysis: makeDeepAnalysis() }),
        makeItem("2"),
      ];
      mockFetchHF.mockResolvedValueOnce(rawItems);
      mockAnalyzeHighScoreItems.mockResolvedValue(analyzedItems);
      mockSave.mockReturnValue(2);

      await runResearch({ silent: true });

      expect(mockSave).toHaveBeenCalledWith(analyzedItems);
    });
  });

  describe("source failure handling", () => {
    it("continues processing when a source fails", async () => {
      const hfItems = [makeItem("hf1")];
      mockFetchHF.mockResolvedValueOnce(hfItems);
      mockFetchArxiv.mockRejectedValueOnce(new Error("arXiv unavailable"));
      mockAnalyzeHighScoreItems.mockResolvedValue(hfItems);

      const report = await runResearch({ silent: true });

      // HF items still processed despite arXiv failure
      expect(mockAnalyzeHighScoreItems).toHaveBeenCalledWith(hfItems);
      expect(report).toBeDefined();
    });
  });
});
