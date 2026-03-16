/**
 * Tests for source fetchers using mocked HTTP.
 * We mock the http module to avoid real network calls.
 */

import { fetchHuggingFacePapers } from "../../src/research/sources/huggingface";
import { fetchArxivPapers } from "../../src/research/sources/arxiv";
import * as httpModule from "../../src/research/http";

jest.mock("../../src/research/http");
const mockFetchUrl = httpModule.fetchUrl as jest.MockedFunction<typeof httpModule.fetchUrl>;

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
  beforeEach(() => mockFetchUrl.mockResolvedValue(HF_FIXTURE));

  it("returns research items for each paper", async () => {
    const items = await fetchHuggingFacePapers(2);
    expect(items).toHaveLength(2);
  });

  it("sets source to huggingface_papers", async () => {
    const items = await fetchHuggingFacePapers(2);
    expect(items.every((i) => i.source === "huggingface_papers")).toBe(true);
  });

  it("constructs the correct URL", async () => {
    const items = await fetchHuggingFacePapers(2);
    expect(items[0].url).toBe("https://huggingface.co/papers/2312.00001");
  });

  it("categorizes correctly", async () => {
    const items = await fetchHuggingFacePapers(2);
    // "New LLM Foundation Model" → new_model
    expect(items[0].category).toBe("new_model");
    // "LoRA Adapters" → training_technique
    expect(items[1].category).toBe("training_technique");
  });

  it("maps authors", async () => {
    const items = await fetchHuggingFacePapers(2);
    expect(items[0].authors).toEqual(["Alice", "Bob"]);
  });

  it("truncates summary to 500 chars", async () => {
    const longSummary = "x".repeat(600);
    mockFetchUrl.mockResolvedValueOnce(
      JSON.stringify([{ id: "abc", title: "T", summary: longSummary, publishedAt: "2024-01-01T00:00:00Z", authors: [] }])
    );
    const items = await fetchHuggingFacePapers(1);
    expect(items[0].summary.length).toBeLessThanOrEqual(500);
  });
});

describe("fetchArxivPapers", () => {
  beforeEach(() => mockFetchUrl.mockResolvedValue(ARXIV_FIXTURE));

  it("returns research items for each entry", async () => {
    const items = await fetchArxivPapers(2);
    expect(items).toHaveLength(2);
  });

  it("sets source to arxiv", async () => {
    const items = await fetchArxivPapers(2);
    expect(items.every((i) => i.source === "arxiv")).toBe(true);
  });

  it("strips version suffix from arXiv ID", async () => {
    const items = await fetchArxivPapers(2);
    expect(items[0].id).toBe("arxiv_2401.00001");
    expect(items[1].id).toBe("arxiv_2401.00002");
  });

  it("constructs correct arXiv URL", async () => {
    const items = await fetchArxivPapers(2);
    expect(items[0].url).toBe("https://arxiv.org/abs/2401.00001");
  });

  it("flags agent/code-generation items for ops", async () => {
    const items = await fetchArxivPapers(2);
    // "Multi-Agent Code Generation Framework" should be flagged
    expect(items[0].flaggedForOps).toBe(true);
  });

  it("parses multiple authors", async () => {
    const items = await fetchArxivPapers(2);
    expect(items[0].authors).toEqual(["Dave", "Eve"]);
  });
});
