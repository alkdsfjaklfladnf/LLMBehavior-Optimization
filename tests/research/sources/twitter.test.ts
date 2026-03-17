import { fetchTwitter } from "../../../src/research/sources/twitter";
import * as childProcess from "child_process";
import * as httpModule from "../../../src/research/http";
import * as configModule from "../../../src/research/config";

jest.mock("child_process");
jest.mock("../../../src/research/http");
jest.mock("../../../src/research/config");

const mockExec = (childProcess as any).exec as jest.Mock;
const mockFetchUrl = httpModule.fetchUrl as jest.MockedFunction<
  typeof httpModule.fetchUrl
>;
const mockGetSourceConfig = configModule.getSourceConfig as jest.MockedFunction<
  typeof configModule.getSourceConfig
>;
const mockGetQueriesForSource = configModule.getQueriesForSource as jest.MockedFunction<
  typeof configModule.getQueriesForSource
>;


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

  it("should handle ENOENT error when bird binary is not installed", async () => {
    mockGetQueriesForSource.mockReturnValue(["AI"]);
    const enoentError = Object.assign(new Error("spawn bird ENOENT"), { code: "ENOENT" });
    mockExec.mockImplementation((_cmd: string, callback: Function) => {
      callback(enoentError, "", "");
    });
    mockFetchUrl.mockResolvedValue(JINA_AI_OUTPUT);

    const items = await fetchTwitter();
    // Falls back to Jina gracefully without throwing
    expect(mockFetchUrl).toHaveBeenCalled();
    expect(items.length).toBeGreaterThan(0);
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
