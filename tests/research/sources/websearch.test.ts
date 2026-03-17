import {
  generateSearchQueries,
  fetchWebSearch,
} from "../../../src/research/sources/websearch";
import * as httpModule from "../../../src/research/http";

jest.mock("../../../src/research/http");

const mockFetchUrl = httpModule.fetchUrl as jest.MockedFunction<
  typeof httpModule.fetchUrl
>;

const JINA_SEARCH_OUTPUT = `
[Web Result]
Source: https://example.com/result1
Title: A new AI benchmark
Published: 2024-03-15
Content: This is a great result about a new AI benchmark.

[Web Result]
Source: https://example.com/result2
Title: A new AI tool has been released
Published: 2024-03-14
Content: This is a new tool for AI development.
`;

describe("generateSearchQueries", () => {
  it("should generate queries with modifiers", () => {
    const keywords = ["AI"];
    const queries = generateSearchQueries(keywords);
    expect(queries).toHaveLength(1 + 6); // 1 original + 6 modifiers
    expect(queries).toContain("AI");
    expect(queries).toContain("AI release");
    expect(queries).toContain("AI 2026");
  });
});

describe("fetchWebSearch", () => {
  beforeEach(() => {
    process.env.JINA_API_KEY = "test-jina-key";
    mockFetchUrl.mockResolvedValue(JINA_SEARCH_OUTPUT);
  });

  afterEach(() => {
    delete process.env.JINA_API_KEY;
    mockFetchUrl.mockClear();
  });

  it("should call Jina AI for each generated query", async () => {
    await fetchWebSearch(["AI"], 5);
    // 1 keyword + 6 modifiers = 7 queries
    expect(mockFetchUrl).toHaveBeenCalledTimes(7);
    expect(mockFetchUrl).toHaveBeenCalledWith("https://s.jina.ai/AI");
    expect(mockFetchUrl).toHaveBeenCalledWith("https://s.jina.ai/AI%20release");
  });
  
  it("should parse Jina AI output and map to ResearchItem", async () => {
    const recentDate = new Date();
    const JINA_OUTPUT_WITH_RECENT_DATE = `
[Web Result]
Source: https://example.com/result1
Title: A new AI benchmark
Published: ${recentDate.toISOString().split("T")[0]}
Content: This is a great result about a new AI benchmark.
`;
    mockFetchUrl.mockResolvedValue(JINA_OUTPUT_WITH_RECENT_DATE);
    const items = await fetchWebSearch(["AI"], 5);
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe("web_example.com_result1");
    expect(items[0].source).toBe("websearch");
    expect(items[0].title).toBe("A new AI benchmark");
    expect(items[0].summary).toBe("This is a great result about a new AI benchmark.");
    expect(items[0].url).toBe("https://example.com/result1");
    expect(items[0].publishedAt).toBe(new Date(recentDate.toISOString().split("T")[0]).toISOString());
  });

  it("should filter out old results", async () => {
    const OLD_JINA_OUTPUT = `
[Web Result]
Source: https://example.com/result1
Title: A new AI benchmark
Published: 2023-01-01
Content: This is an old result.
`;
    mockFetchUrl.mockResolvedValue(OLD_JINA_OUTPUT);
    const items = await fetchWebSearch(["AI"], 5);
    expect(items).toHaveLength(0);
  });

  it("should filter out results that do not match keywords", async () => {
    const recentDate = new Date();
    const JINA_OUTPUT_NO_KEYWORD = `
[Web Result]
Source: https://example.com/result1
Title: A new benchmark
Published: ${recentDate.toISOString().split("T")[0]}
Content: This is a result about something else.
`;
    mockFetchUrl.mockResolvedValue(JINA_OUTPUT_NO_KEYWORD);
    const items = await fetchWebSearch(["AI"], 5);
    expect(items).toHaveLength(0);
  });

  it("should skip and warn if JINA_API_KEY is not set", async () => {
    delete process.env.JINA_API_KEY;
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    const items = await fetchWebSearch(["AI"], 5);
    expect(items).toHaveLength(0);
    expect(mockFetchUrl).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith("JINA_API_KEY not set, skipping web search");
    warnSpy.mockRestore();
  });

  it("should deduplicate results by URL", async () => {
    const recentDate = new Date();
    const JINA_OUTPUT_DUPLICATE = `
[Web Result]
Source: https://example.com/result1
Title: A new AI benchmark
Published: ${recentDate.toISOString().split("T")[0]}
Content: This is a great result about a new AI benchmark.
`;
    mockFetchUrl.mockResolvedValue(JINA_OUTPUT_DUPLICATE);
    const items = await fetchWebSearch(["AI", "benchmark"], 5);
    // Even with multiple queries, only one item should be returned
    expect(items).toHaveLength(1);
  });
});
