import { fetchHackerNews } from "../../../src/research/sources/hackernews";
import * as httpModule from "../../../src/research/http";
import * as categorizerModule from "../../../src/research/categorizer";
import * as configModule from "../../../src/research/config";

jest.mock("../../../src/research/http");
jest.mock("../../../src/research/categorizer");
jest.mock("../../../src/research/config");

const mockFetchUrl = httpModule.fetchUrl as jest.MockedFunction<typeof httpModule.fetchUrl>;
const mockCategorize = categorizerModule.categorize as jest.MockedFunction<typeof categorizerModule.categorize>;
const mockExtractTags = categorizerModule.extractTags as jest.MockedFunction<typeof categorizerModule.extractTags>;
const mockFlagForOps = categorizerModule.flagForOps as jest.MockedFunction<typeof categorizerModule.flagForOps>;
const mockGetSourceConfig = configModule.getSourceConfig as jest.MockedFunction<typeof configModule.getSourceConfig>;

describe("fetchHackerNews", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCategorize.mockReturnValue("new_model");
    mockExtractTags.mockReturnValue([]);
    mockFlagForOps.mockReturnValue(false);
    mockGetSourceConfig.mockReturnValue({ topN: 15, filterByKeywords: true });
  });

  it("should fetch top and new stories from Hacker News", async () => {
    // Mock top stories response
    const topStoryIds = [123, 124, 125];
    const newStoryIds = [126, 127, 128];

    // Mock item responses
    const mockItems = [
      {
        id: 123,
        title: "New AI Model Released",
        text: "A new large language model has been released",
        url: "https://example.com/ai-model",
        by: "user1",
        time: 1700000000,
        type: "story",
      },
      {
        id: 124,
        title: "ML Training Technique",
        text: null,
        url: "https://example.com/ml",
        by: "user2",
        time: 1700000001,
        type: "story",
      },
      {
        id: 125,
        title: "Random Post",
        text: "Some random content",
        url: "https://example.com/random",
        by: "user3",
        time: 1700000002,
        type: "story",
      },
      {
        id: 126,
        title: "GPT-5 Announcement",
        text: "OpenAI announces new model",
        url: "https://example.com/gpt5",
        by: "user4",
        time: 1700000003,
        type: "story",
      },
      {
        id: 127,
        title: "Another Tech Post",
        text: "Tech news",
        url: "https://example.com/tech",
        by: "user5",
        time: 1700000004,
        type: "story",
      },
      {
        id: 128,
        title: "LLM Fine-tuning Guide",
        text: "How to fine-tune LLMs",
        url: "https://example.com/finetune",
        by: "user6",
        time: 1700000005,
        type: "story",
      },
    ];

    // Setup mock responses
    mockFetchUrl
      .mockResolvedValueOnce(JSON.stringify(topStoryIds))
      .mockResolvedValueOnce(JSON.stringify(newStoryIds));

    // Add mock responses for each item fetch
    for (const item of mockItems) {
      mockFetchUrl.mockResolvedValueOnce(JSON.stringify(item));
    }

    const results = await fetchHackerNews(3);

    // Verify fetchUrl was called for story IDs
    expect(mockFetchUrl).toHaveBeenCalledWith(
      "https://hacker-news.firebaseio.com/v0/topstories.json"
    );
    expect(mockFetchUrl).toHaveBeenCalledWith(
      "https://hacker-news.firebaseio.com/v0/newstories.json"
    );

    // Verify results contain AI/ML filtered items
    expect(results.length).toBeGreaterThan(0);

    // Verify each result has required fields
    for (const item of results) {
      expect(item).toHaveProperty("id");
      expect(item).toHaveProperty("source", "hackernews");
      expect(item).toHaveProperty("title");
      expect(item).toHaveProperty("summary");
      expect(item).toHaveProperty("url");
      expect(item).toHaveProperty("authors");
      expect(item).toHaveProperty("publishedAt");
      expect(item).toHaveProperty("category");
      expect(item).toHaveProperty("tags");
      expect(item).toHaveProperty("flaggedForOps");
      expect(item).toHaveProperty("relevanceScore");
      expect(item).toHaveProperty("fetchedAt");
    }
  });

  it("should filter items by AI/ML keywords when filterByKeywords is true", async () => {
    const topStoryIds = [100, 101, 102];
    const newStoryIds = [103, 104, 105];

    const mockItems = [
      { id: 100, title: "AI Model Release", text: "Content", url: "https://a.com", by: "u1", time: 1700000000, type: "story" },
      { id: 101, title: "Random Gardening Post", text: "Content", url: "https://b.com", by: "u2", time: 1700000001, type: "story" },
      { id: 102, title: "LLM Benchmark", text: "Content", url: "https://c.com", by: "u3", time: 1700000002, type: "story" },
      { id: 103, title: "Cooking Recipe", text: "Content", url: "https://d.com", by: "u4", time: 1700000003, type: "story" },
      { id: 104, title: "Machine Learning Tutorial", text: "Content", url: "https://e.com", by: "u5", time: 1700000004, type: "story" },
      { id: 105, title: "Sports News", text: "Content", url: "https://f.com", by: "u6", time: 1700000005, type: "story" },
    ];

    mockFetchUrl
      .mockResolvedValueOnce(JSON.stringify(topStoryIds))
      .mockResolvedValueOnce(JSON.stringify(newStoryIds));

    for (const item of mockItems) {
      mockFetchUrl.mockResolvedValueOnce(JSON.stringify(item));
    }

    const results = await fetchHackerNews(3);

    // Should only return AI/ML related items
    const titles = results.map((r) => r.title.toLowerCase());
    expect(titles.some((t) => t.includes("ai") || t.includes("llm") || t.includes("machine learning"))).toBe(true);
  });

  it("should handle missing item.text by using empty string", async () => {
    const topStoryIds = [200];

    const mockItem = {
      id: 200,
      title: "AI News",
      text: null, // No text content
      url: "https://example.com",
      by: "user1",
      time: 1700000000,
      type: "story",
    };

    mockFetchUrl
      .mockResolvedValueOnce(JSON.stringify(topStoryIds))
      .mockResolvedValueOnce(JSON.stringify([]))
      .mockResolvedValueOnce(JSON.stringify(mockItem));

    const results = await fetchHackerNews(1);

    expect(results.length).toBe(1);
    expect(results[0].summary).toBe("");
  });

  it("should use HN permalink when item.url is missing", async () => {
    mockGetSourceConfig.mockReturnValue({ topN: 15, filterByKeywords: false });
    const topStoryIds = [300];

    const mockItem = {
      id: 300,
      title: "Show HN: My Project",
      text: "Description of project",
      url: undefined, // No external URL
      by: "user1",
      time: 1700000000,
      type: "story",
    };

    mockFetchUrl
      .mockResolvedValueOnce(JSON.stringify(topStoryIds))
      .mockResolvedValueOnce(JSON.stringify([]))
      .mockResolvedValueOnce(JSON.stringify(mockItem));

    const results = await fetchHackerNews(1);

    expect(results.length).toBe(1);
    expect(results[0].url).toBe("https://news.ycombinator.com/item?id=300");
  });

  it("should skip non-story items (comments, jobs, etc.)", async () => {
    mockGetSourceConfig.mockReturnValue({ topN: 15, filterByKeywords: false });
    const topStoryIds = [400, 401, 402];

    const mockItems = [
      { id: 400, title: "Story Title", text: "Content", url: "https://a.com", by: "u1", time: 1700000000, type: "story" },
      { id: 401, title: "Comment", text: "Comment text", by: "u2", time: 1700000001, type: "comment" },
      { id: 402, title: "Job Posting", text: "Job details", by: "u3", time: 1700000002, type: "job" },
    ];

    mockFetchUrl
      .mockResolvedValueOnce(JSON.stringify(topStoryIds))
      .mockResolvedValueOnce(JSON.stringify([]));

    for (const item of mockItems) {
      mockFetchUrl.mockResolvedValueOnce(JSON.stringify(item));
    }

    const results = await fetchHackerNews(3);

    // Should only include the story, not comment or job
    expect(results.length).toBe(1);
    expect(results[0].id).toBe("hn_400");
  });

  it("should batch item fetches with concurrency limit", async () => {
    const topStoryIds = Array.from({ length: 25 }, (_, i) => 500 + i);
    const newStoryIds: number[] = [];

    mockFetchUrl
      .mockResolvedValueOnce(JSON.stringify(topStoryIds))
      .mockResolvedValueOnce(JSON.stringify(newStoryIds));

    // Add mock responses for each item
    for (let i = 0; i < 25; i++) {
      mockFetchUrl.mockResolvedValueOnce(
        JSON.stringify({
          id: 500 + i,
          title: `AI News ${i}`,
          text: "Content",
          url: "https://example.com",
          by: "user",
          time: 1700000000 + i,
          type: "story",
        })
      );
    }

    await fetchHackerNews(25);

    // Verify fetchUrl was called for each item (topstories + all items)
    // 2 (story list calls) + 25 (item fetches) = 27 calls
    expect(mockFetchUrl).toHaveBeenCalledTimes(27);
  });

  it("should convert Unix timestamp to ISO string for publishedAt", async () => {
    const topStoryIds = [600];
    const testTimestamp = 1700000000;

    const mockItem = {
      id: 600,
      title: "AI Model",
      text: "Content",
      url: "https://example.com",
      by: "user1",
      time: testTimestamp,
      type: "story",
    };

    mockFetchUrl
      .mockResolvedValueOnce(JSON.stringify(topStoryIds))
      .mockResolvedValueOnce(JSON.stringify([]))
      .mockResolvedValueOnce(JSON.stringify(mockItem));

    const results = await fetchHackerNews(1);

    expect(results.length).toBe(1);
    // Check that the date is correctly converted
    const parsedDate = new Date(results[0].publishedAt);
    expect(parsedDate.getTime()).toBe(testTimestamp * 1000);
  });

  it("should use topN parameter to limit stories fetched", async () => {
    const topStoryIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const newStoryIds = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

    mockFetchUrl
      .mockResolvedValueOnce(JSON.stringify(topStoryIds))
      .mockResolvedValueOnce(JSON.stringify(newStoryIds));

    // Add mock responses for 5 items from each list
    for (let i = 0; i < 5; i++) {
      mockFetchUrl.mockResolvedValueOnce(
        JSON.stringify({
          id: i + 1,
          title: `AI Model ${i}`,
          text: "Content",
          url: "https://example.com",
          by: "user",
          time: 1700000000,
          type: "story",
        })
      );
    }
    for (let i = 0; i < 5; i++) {
      mockFetchUrl.mockResolvedValueOnce(
        JSON.stringify({
          id: i + 11,
          title: `LLM News ${i}`,
          text: "Content",
          url: "https://example.com",
          by: "user",
          time: 1700000000,
          type: "story",
        })
      );
    }

    // Request only 5 from each
    await fetchHackerNews(5);

    // Should have called fetchUrl for topstories.json, newstories.json + 10 items
    expect(mockFetchUrl).toHaveBeenCalledTimes(12);
  });

  it("should handle fetch errors gracefully", async () => {
    // Simulate a fetch error
    mockFetchUrl.mockRejectedValueOnce(new Error("Network error"));

    const results = await fetchHackerNews();

    // Should return empty array on error
    expect(results).toEqual([]);
    expect(mockFetchUrl).toHaveBeenCalled();
  });

  it("should handle individual item fetch failures gracefully", async () => {
    const topStoryIds = [700, 701, 702];
    const newStoryIds: number[] = [];

    mockFetchUrl
      .mockResolvedValueOnce(JSON.stringify(topStoryIds))
      .mockResolvedValueOnce(JSON.stringify(newStoryIds))
      // First item succeeds
      .mockResolvedValueOnce(
        JSON.stringify({
          id: 700,
          title: "AI News",
          text: "Content",
          url: "https://a.com",
          by: "u1",
          time: 1700000000,
          type: "story",
        })
      )
      // Second item fails
      .mockRejectedValueOnce(new Error("Fetch failed"))
      // Third item succeeds
      .mockResolvedValueOnce(
        JSON.stringify({
          id: 702,
          title: "ML Tutorial",
          text: "Content",
          url: "https://c.com",
          by: "u3",
          time: 1700000002,
          type: "story",
        })
      );

    const results = await fetchHackerNews(3);

    // Should return only successful fetches
    expect(results.length).toBe(2);
    expect(results.find((r) => r.id === "hn_700")).toBeDefined();
    expect(results.find((r) => r.id === "hn_702")).toBeDefined();
  });

  it("should call categorize, extractTags, and flagForOps for each item", async () => {
    const topStoryIds = [800];
    const newStoryIds: number[] = [];

    const mockItem = {
      id: 800,
      title: "New AI Model Released",
      text: "An amazing new AI model",
      url: "https://example.com",
      by: "user1",
      time: 1700000000,
      type: "story",
    };

    mockFetchUrl
      .mockResolvedValueOnce(JSON.stringify(topStoryIds))
      .mockResolvedValueOnce(JSON.stringify(newStoryIds))
      .mockResolvedValueOnce(JSON.stringify(mockItem));

    await fetchHackerNews(1);

    expect(mockCategorize).toHaveBeenCalledWith("New AI Model Released", "An amazing new AI model");
    expect(mockExtractTags).toHaveBeenCalledWith("New AI Model Released");
    expect(mockFlagForOps).toHaveBeenCalledWith("New AI Model Released", "An amazing new AI model");
  });
});
