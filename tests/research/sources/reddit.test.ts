import { fetchReddit } from "../../../src/research/sources/reddit";
import * as httpModule from "../../../src/research/http";
import * as categorizerModule from "../../../src/research/categorizer";

jest.mock("../../../src/research/http");
jest.mock("../../../src/research/categorizer");

const mockFetchUrl = httpModule.fetchUrl as jest.MockedFunction<
  typeof httpModule.fetchUrl
>;
const mockCategorize = categorizerModule.categorize as jest.MockedFunction<
  typeof categorizerModule.categorize
>;
const mockExtractTags = categorizerModule.extractTags as jest.MockedFunction<
  typeof categorizerModule.extractTags
>;
const mockFlagForOps = categorizerModule.flagForOps as jest.MockedFunction<
  typeof categorizerModule.flagForOps
>;

describe("fetchReddit", () => {
  beforeEach(() => {
    mockFetchUrl.mockClear();
    mockCategorize.mockClear();
    mockExtractTags.mockClear();
    mockFlagForOps.mockClear();

    mockCategorize.mockReturnValue("new_model");
    mockExtractTags.mockReturnValue(["test-tag"]);
    mockFlagForOps.mockReturnValue(false);
  });

  const mockRedditResponse = {
    data: {
      children: [
        {
          data: {
            title: "Test Post 1: AI advancements",
            selftext:
              "This is a summary of AI advancements. ".repeat(30) + "The end.", // Longer than 500 chars
            permalink: "/r/MachineLearning/comments/12345/test_post_1_ai_advancements/",
            author: "user1",
            created_utc: 1678886400, // March 15, 2023 12:00:00 PM UTC
            url: "https://external.link/to/post1",
          },
        },
        {
          data: {
            title: "Test Post 2: Local LLama discussion",
            selftext: "Another interesting discussion about LLMs.",
            permalink: "/r/LocalLLaMA/comments/67890/test_post_2_local_llama_discussion/",
            author: "user2",
            created_utc: 1678972800, // March 16, 2023 12:00:00 PM UTC
            url: "", // Simulate missing URL
          },
        },
      ],
    },
  };

  it("should fetch posts from specified subreddits and return ResearchItems", async () => {
    mockFetchUrl.mockResolvedValueOnce(JSON.stringify(mockRedditResponse)); // For first subreddit
    mockFetchUrl.mockResolvedValueOnce(JSON.stringify(mockRedditResponse)); // For second subreddit

    const subreddits = ["MachineLearning", "LocalLLaMA"];
    const result = await fetchReddit(subreddits);

    expect(mockFetchUrl).toHaveBeenCalledTimes(2);
    expect(mockFetchUrl).toHaveBeenCalledWith(
      "https://www.reddit.com/r/MachineLearning/hot.json?limit=25",
      15000,
      { "User-Agent": "PaperclipResearchBot/1.0" }
    );
    expect(mockFetchUrl).toHaveBeenCalledWith(
      "https://www.reddit.com/r/LocalLLaMA/hot.json?limit=25",
      15000,
      { "User-Agent": "PaperclipResearchBot/1.0" }
    );

    expect(result).toHaveLength(4); // 2 subreddits * 2 posts each

    // Check first post
    const post1 = result[0];
    expect(post1.source).toBe("reddit");
    expect(post1.title).toBe("Test Post 1: AI advancements");
    expect(post1.summary).toHaveLength(500); // Check truncation
    expect(post1.summary.endsWith("The end.")).toBe(false); // Should be truncated before "The end."
    expect(post1.url).toBe("https://external.link/to/post1");
    expect(post1.authors).toEqual(["user1"]);
    expect(post1.publishedAt).toBe(new Date(1678886400 * 1000).toISOString());
    expect(post1.category).toBe("new_model");
    expect(post1.tags).toEqual(["test-tag"]);
    expect(post1.flaggedForOps).toBe(false);

    // Check second post (missing URL)
    const post2 = result[1];
    expect(post2.url).toBe("https://www.reddit.com/r/LocalLLaMA/comments/67890/test_post_2_local_llama_discussion/"); // Should use permalink

    expect(mockCategorize).toHaveBeenCalledTimes(4);
    expect(mockExtractTags).toHaveBeenCalledTimes(4);
    expect(mockFlagForOps).toHaveBeenCalledTimes(4);
  });

  it("should handle an empty response from Reddit API", async () => {
    mockFetchUrl.mockResolvedValueOnce(JSON.stringify({ data: { children: [] } }));
    const subreddits = ["EmptySubreddit"];
    const result = await fetchReddit(subreddits);

    expect(result).toHaveLength(0);
  });

  it("should handle errors during fetching and continue with other subreddits", async () => {
    mockFetchUrl.mockRejectedValueOnce(new Error("Network error")); // First subreddit fails
    mockFetchUrl.mockResolvedValueOnce(JSON.stringify(mockRedditResponse)); // Second subreddit succeeds

    const subreddits = ["FailingSubreddit", "SucceedingSubreddit"];
    const result = await fetchReddit(subreddits);

    expect(mockFetchUrl).toHaveBeenCalledTimes(2);
    expect(result).toHaveLength(2); // Only posts from the succeeding subreddit
    expect(result[0].title).toBe("Test Post 1: AI advancements");
  });

  it("should use default postsPerSub if not provided", async () => {
    mockFetchUrl.mockResolvedValueOnce(JSON.stringify(mockRedditResponse));
    await fetchReddit(["TestSub"]);
    expect(mockFetchUrl).toHaveBeenCalledWith(
      "https://www.reddit.com/r/TestSub/hot.json?limit=25",
      expect.any(Number),
      expect.any(Object)
    );
  });

  it("should use provided postsPerSub", async () => {
    mockFetchUrl.mockResolvedValueOnce(JSON.stringify(mockRedditResponse));
    await fetchReddit(["TestSub"], 10);
    expect(mockFetchUrl).toHaveBeenCalledWith(
      "https://www.reddit.com/r/TestSub/hot.json?limit=10",
      expect.any(Number),
      expect.any(Object)
    );
  });

  it("should generate unique IDs for each research item", async () => {
    mockFetchUrl.mockResolvedValueOnce(JSON.stringify(mockRedditResponse));
    const result = await fetchReddit(["TestSub"]);
    const ids = result.map(item => item.id);
    const uniqueIds = new Set(ids);
    expect(ids.length).toBe(uniqueIds.size);
  });

  it("should use default subreddits when none are provided", async () => {
    mockFetchUrl.mockResolvedValueOnce(JSON.stringify({
      data: {
        children: [{
          data: {
            title: "Default Subreddit Post",
            selftext: "Content",
            permalink: "/r/MachineLearning/comments/xyz/default/",
            author: "default_user",
            created_utc: 1678886400,
            url: "http://example.com/default"
          }
        }]
      }
    }));
    const result = await fetchReddit(undefined, 1);
    expect(mockFetchUrl).toHaveBeenCalledWith(
      "https://www.reddit.com/r/MachineLearning/hot.json?limit=1",
      expect.any(Number),
      expect.any(Object)
    );
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("Default Subreddit Post");
  });
});
