import { fetchPapers, formatDigest, postDigestComment } from "../../src/research/digest-cron";
import * as httpModule from "../../src/research/http";

jest.mock("../../src/research/http");

const mockFetchUrl = httpModule.fetchUrl as jest.MockedFunction<
  typeof httpModule.fetchUrl
>;

const HF_FIXTURE = JSON.stringify([
  {
    id: "2312.00001",
    title: "A New LLM Foundation Model",
    summary: "We present a new transformer-based large language model.",
    publishedAt: "2024-01-15T00:00:00Z",
    authors: [{ name: "Alice" }, { name: "Bob" }],
    upvotes: 50,
  },
  {
    id: "2312.00002",
    title: "Efficient Fine-Tuning with LoRA",
    summary: "We propose a new LoRA fine-tuning method.",
    publishedAt: "2024-01-14T00:00:00Z",
    authors: [{ name: "Carol" }],
    upvotes: 20,
  },
]);

describe("fetchPapers", () => {
  afterEach(() => {
    mockFetchUrl.mockClear();
  });

  it("fetches and parses papers from HuggingFace API", async () => {
    mockFetchUrl.mockResolvedValue(HF_FIXTURE);
    const papers = await fetchPapers();
    expect(papers).toHaveLength(2);
    expect(papers[0].id).toBe("2312.00001");
    expect(papers[0].title).toBe("A New LLM Foundation Model");
    expect(papers[0].authors).toEqual([{ name: "Alice" }, { name: "Bob" }]);
  });

  it("calls the HuggingFace papers API URL", async () => {
    mockFetchUrl.mockResolvedValue(HF_FIXTURE);
    await fetchPapers();
    expect(mockFetchUrl).toHaveBeenCalledWith(
      "https://huggingface.co/api/papers?limit=10"
    );
  });

  it("throws when response is not an array", async () => {
    mockFetchUrl.mockResolvedValue(JSON.stringify({ error: "bad" }));
    await expect(fetchPapers()).rejects.toThrow(
      "Unexpected response from HuggingFace API"
    );
  });

  it("propagates HTTP errors from fetchUrl", async () => {
    mockFetchUrl.mockRejectedValue(new Error("HTTP 429 for https://huggingface.co/api/papers"));
    await expect(fetchPapers()).rejects.toThrow("HTTP 429");
  });
});

describe("formatDigest", () => {
  const papers = JSON.parse(HF_FIXTURE);

  it("includes paper titles as markdown links", () => {
    const digest = formatDigest(papers);
    expect(digest).toContain(
      "[A New LLM Foundation Model](https://huggingface.co/papers/2312.00001)"
    );
    expect(digest).toContain(
      "[Efficient Fine-Tuning with LoRA](https://huggingface.co/papers/2312.00002)"
    );
  });

  it("includes author names", () => {
    const digest = formatDigest(papers);
    expect(digest).toContain("Alice, Bob");
    expect(digest).toContain("Carol");
  });

  it("includes upvote counts", () => {
    const digest = formatDigest(papers);
    expect(digest).toContain("Upvotes:** 50");
    expect(digest).toContain("Upvotes:** 20");
  });

  it("includes published date (date portion only)", () => {
    const digest = formatDigest(papers);
    expect(digest).toContain("2024-01-15");
  });

  it("includes digest header and source link", () => {
    const digest = formatDigest(papers);
    expect(digest).toContain("## Daily AI Research Digest");
    expect(digest).toContain("[HuggingFace Papers](https://huggingface.co/papers)");
  });

  it("includes paper count", () => {
    const digest = formatDigest(papers);
    expect(digest).toContain("**Count:** 2 papers");
  });

  it("truncates summary to 400 characters", () => {
    const longSummary = "x".repeat(600);
    const digest = formatDigest([
      { id: "abc", title: "Test Paper", summary: longSummary, authors: [] },
    ]);
    expect(digest).toContain("x".repeat(400));
    expect(digest).not.toContain("x".repeat(401));
  });

  it("shows placeholder when summary is missing", () => {
    const digest = formatDigest([{ id: "abc", title: "No Summary", authors: [] }]);
    expect(digest).toContain("_No abstract available._");
  });

  it("shows Unknown authors when authors array is empty", () => {
    const digest = formatDigest([{ id: "abc", title: "T", summary: "S", authors: [] }]);
    expect(digest).toContain("**Authors:** Unknown");
  });

  it("shows Unknown published date when publishedAt is missing", () => {
    const digest = formatDigest([{ id: "abc", title: "T", summary: "S" }]);
    expect(digest).toContain("Published:** Unknown");
  });

  it("handles empty papers array gracefully", () => {
    const digest = formatDigest([]);
    expect(digest).toContain("## Daily AI Research Digest");
    expect(digest).toContain("**Count:** 0 papers");
  });
});

describe("postDigestComment", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("posts comment and returns comment ID", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: "comment-abc123" }),
    }) as unknown as typeof fetch;

    const id = await postDigestComment(
      "## Test Digest",
      "http://localhost:3100",
      "test-key"
    );

    expect(id).toBe("comment-abc123");
  });

  it("calls the correct Paperclip issues endpoint", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: "x" }),
    }) as unknown as typeof fetch;

    await postDigestComment("body", "http://localhost:3100", "my-key");

    expect(global.fetch).toHaveBeenCalledWith(
      "http://localhost:3100/api/issues/079880a0-9eb4-49d8-a956-1602a74597d8/comments",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer my-key",
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({ body: "body" }),
      })
    );
  });

  it("throws a descriptive error on non-OK response", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => "Unauthorized",
    }) as unknown as typeof fetch;

    await expect(
      postDigestComment("body", "http://localhost:3100", "bad-key")
    ).rejects.toThrow("Failed to post digest comment: 401 Unauthorized");
  });

  it("throws on 500 server error", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => "Internal Server Error",
    }) as unknown as typeof fetch;

    await expect(
      postDigestComment("body", "http://localhost:3100", "key")
    ).rejects.toThrow("Failed to post digest comment: 500 Internal Server Error");
  });

  it("propagates fetch network errors", async () => {
    global.fetch = jest.fn().mockRejectedValue(
      new Error("ECONNREFUSED")
    ) as unknown as typeof fetch;

    await expect(
      postDigestComment("body", "http://localhost:3100", "key")
    ).rejects.toThrow("ECONNREFUSED");
  });
});
