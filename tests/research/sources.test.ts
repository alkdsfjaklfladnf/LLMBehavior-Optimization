/**
 * Tests for source fetchers using mocked HTTP.
 * We mock the http module to avoid real network calls.
 */

import { fetchHuggingFacePapers } from "../../src/research/sources/huggingface";
import { fetchArxivPapers } from "../../src/research/sources/arxiv";
import * as httpModule from "../../src/research/http";
import * as configModule from "../../src/research/config";

jest.mock("../../src/research/http");
jest.mock("../../src/research/config");

const mockFetchUrl = httpModule.fetchUrl as jest.MockedFunction<typeof httpModule.fetchUrl>;
const mockGetSourceConfig = configModule.getSourceConfig as jest.MockedFunction<typeof configModule.getSourceConfig>;
const mockGetQueriesForSource = configModule.getQueriesForSource as jest.MockedFunction<typeof configModule.getQueriesForSource>;

import { fetchTwitter } from "../../src/research/sources/twitter";
import * as childProcess from "child_process";
jest.mock("child_process");
const mockExec = (childProcess as any).exec as jest.Mock;

const BIRD_CLI_OUTPUT = `
[
  {
    "tweet_id": "1768267781308350484",
    "created_at": "2024-03-14T12:34:56Z",
    "text": "This is a tweet about a new AI model.",
    "author_name": "AI News",
    "author_handle": "ainews",
    "url": "https://twitter.com/ainews/status/1768267781308350484"
  },
  {
    "tweet_id": "1768267781308350485",
    "created_at": "2024-03-14T12:35:00Z",
    "text": "Another tweet about AI tools.",
    "author_name": "Dev Tools",
    "author_handle": "devtools",
    "url": "https://twitter.com/devtools/status/1768267781308350485"
  }
]
`;

const JINA_AI_OUTPUT = `
# Markdown output from Jina AI

## A tweet about AI
This is the content of a tweet about AI from Jina.

## Another tweet
This is another tweet from Jina.
`;

const HF_FIXTURE = JSON.stringify([
  {
    id: "2312.00001",
    title: "A New LLM Foundation Model",
    summary: "We present a new transformer-based large language model with improved benchmarks.",
    publishedAt: "2024-01-15T00:00:00Z",
    authors: [{ name: "Alice" }, { name: "Bob" }],
    upvotes: 50,
  },
  {
    id: "2312.00002",
    title: "Efficient Fine-Tuning with LoRA Adapters",
    summary: "We propose a new LoRA fine-tuning method for instruction following.",
    publishedAt: "2024-01-14T00:00:00Z",
    authors: [{ name: "Carol" }],
    upvotes: 20,
  },
]);

const ARXIV_FIXTURE = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>ArXiv Query</title>
  <entry>
    <id>http://arxiv.org/abs/2401.00001v1</id>
    <title>Multi-Agent Code Generation Framework</title>
    <summary>We introduce a multi-agent system for autonomous code generation using LLM agents.</summary>
    <published>2024-01-10T00:00:00Z</published>
    <author><name>Dave</name></author>
    <author><name>Eve</name></author>
  </entry>
  <entry>
    <id>http://arxiv.org/abs/2401.00002v2</id>
    <title>Scaling Laws for Reasoning</title>
    <summary>An empirical study of scaling laws for LLM reasoning capabilities.</summary>
    <published>2024-01-09T00:00:00Z</published>
    <author><name>Frank</name></author>
  </entry>
</feed>`;

describe("fetchHuggingFacePapers", () => {
  beforeEach(() => {
    mockFetchUrl.mockResolvedValue(HF_FIXTURE);
    mockGetSourceConfig.mockReturnValue({ limit: 2 });
  });

  it("returns research items for each paper", async () => {
    const items = await fetchHuggingFacePapers();
    expect(items).toHaveLength(2);
  });

  it("sets source to huggingface_papers", async () => {
    const items = await fetchHuggingFacePapers();
    expect(items.every((i) => i.source === "huggingface_papers")).toBe(true);
  });

  it("constructs the correct URL", async () => {
    const items = await fetchHuggingFacePapers();
    expect(items[0].url).toBe("https://huggingface.co/papers/2312.00001");
  });

  it("categorizes correctly", async () => {
    const items = await fetchHuggingFacePapers();
    // "New LLM Foundation Model" → new_model
    expect(items[0].category).toBe("new_model");
    // "LoRA Adapters" → training_technique
    expect(items[1].category).toBe("training_technique");
  });

  it("maps authors", async () => {
    const items = await fetchHuggingFacePapers();
    expect(items[0].authors).toEqual(["Alice", "Bob"]);
  });

  it("truncates summary to 500 chars", async () => {
    const longSummary = "x".repeat(600);
    mockFetchUrl.mockResolvedValueOnce(
      JSON.stringify([{ id: "abc", title: "T", summary: longSummary, publishedAt: "2024-01-01T00:00:00Z", authors: [] }])
    );
    const items = await fetchHuggingFacePapers();
    expect(items[0].summary.length).toBeLessThanOrEqual(500);
  });
});

describe("fetchArxivPapers", () => {
  beforeEach(() => {
    mockFetchUrl.mockResolvedValue(ARXIV_FIXTURE);
    mockGetSourceConfig.mockReturnValue({ limit: 2, categories: ["cs.AI", "cs.LG"] });
  });

  it("returns research items for each entry", async () => {
    const items = await fetchArxivPapers();
    expect(items).toHaveLength(2);
  });

  it("sets source to arxiv", async () => {
    const items = await fetchArxivPapers();
    expect(items.every((i) => i.source === "arxiv")).toBe(true);
  });

  it("strips version suffix from arXiv ID", async () => {
    const items = await fetchArxivPapers();
    expect(items[0].id).toBe("arxiv_2401.00001");
    expect(items[1].id).toBe("arxiv_2401.00002");
  });

  it("constructs correct arXiv URL", async () => {
    const items = await fetchArxivPapers();
    expect(items[0].url).toBe("https://arxiv.org/abs/2401.00001");
  });

  it("flags agent/code-generation items for ops", async () => {
    const items = await fetchArxivPapers();
    // "Multi-Agent Code Generation Framework" should be flagged
    expect(items[0].flaggedForOps).toBe(true);
  });

  it("parses multiple authors", async () => {
    const items = await fetchArxivPapers();
    expect(items[0].authors).toEqual(["Dave", "Eve"]);
  });
});

describe("fetchTwitter", () => {
  beforeEach(() => {
    mockGetSourceConfig.mockReturnValue({ engine: "bird", resultsPerQuery: 10 });
    mockGetQueriesForSource.mockReturnValue(["AI", "ML"]);
  });

  afterEach(() => {
    mockExec.mockClear();
    mockFetchUrl.mockClear();
    mockGetSourceConfig.mockClear();
    mockGetQueriesForSource.mockClear();
  });

  it("should call bird CLI for each keyword", async () => {
    mockExec.mockImplementation((command, callback) => {
      callback(null, BIRD_CLI_OUTPUT, "");
    });

    await fetchTwitter();
    expect(mockExec).toHaveBeenCalledTimes(2);
    expect(mockExec).toHaveBeenCalledWith(
      'bird search "AI" -n 10',
      expect.any(Function)
    );
    expect(mockExec).toHaveBeenCalledWith(
      'bird search "ML" -n 10',
      expect.any(Function)
    );
  });
  
  it("should parse bird CLI output correctly", async () => {
    mockGetQueriesForSource.mockReturnValue(["AI"]);
    mockExec.mockImplementation((command, callback) => {
      callback(null, BIRD_CLI_OUTPUT, "");
    });

    const items = await fetchTwitter();
    expect(items).toHaveLength(2);
    expect(items[0].id).toBe("twitter_1768267781308350484");
    expect(items[0].source).toBe("twitter");
    expect(items[0].title).toBe("This is a tweet about a new AI model.");
    expect(items[0].summary).toBe("This is a tweet about a new AI model.");
    expect(items[0].url).toBe("https://twitter.com/ainews/status/1768267781308350484");
    expect(items[0].authors).toEqual(["AI News"]);
    expect(items[1].category).toBe("skill_tool");
  });
  
  it("should fall back to Jina AI if bird CLI fails", async () => {
    mockGetQueriesForSource.mockReturnValue(["AI"]);
    mockExec.mockImplementation((command, callback) => {
      callback(new Error("Command failed"), "", "error");
    });
    mockFetchUrl.mockResolvedValue(JINA_AI_OUTPUT);

    await fetchTwitter();

    expect(mockFetchUrl).toHaveBeenCalledTimes(1);
    expect(mockFetchUrl).toHaveBeenCalledWith("https://r.jina.ai/https://x.com/search?q=AI");
  });

  it("should parse Jina AI output correctly on fallback", async () => {
    mockGetQueriesForSource.mockReturnValue(["AI"]);
    mockExec.mockImplementation((command, callback) => {
      callback(new Error("Command failed"), "", "error");
    });
    mockFetchUrl.mockResolvedValue(JINA_AI_OUTPUT);

    const items = await fetchTwitter();
    expect(items).toHaveLength(2);
    expect(items[0].id).toBe("twitter_jina_A_tweet_about_AI");
    expect(items[0].source).toBe("twitter");
    expect(items[0].title).toBe("A tweet about AI");
    expect(items[0].summary).toBe("This is the content of a tweet about AI from Jina.");
    expect(items[0].url).toBe("https://r.jina.ai/https://x.com/search?q=AI");
    expect(items[0].authors).toEqual(["Jina AI Fallback"]);
  });
});
