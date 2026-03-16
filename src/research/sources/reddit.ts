import { ResearchItem } from "../types";
import { categorize, extractTags, flagForOps } from "../categorizer";
import { fetchUrl } from "../http";

interface RedditPostData {
  title: string;
  selftext: string;
  permalink: string;
  author: string;
  created_utc: number;
  url: string; // The URL for the actual content, might be different from permalink
}

interface RedditChild {
  data: RedditPostData;
}

interface RedditListing {
  data: {
    children: RedditChild[];
  };
}

const DEFAULT_SUBREDDITS = [
  "MachineLearning",
  "LocalLLaMA",
  "artificial",
  "ClaudeAI",
  "singularity",
  "StableDiffusion",
  "ChatGPT",
  "OpenAI",
  "PromptEngineering",
  "AutoGPT",
  "LangChain",
  "selfhosted",
  "Futurology",
  "ArtificialIntelligence",
  "MLOps",
];

/**
 * Fetches posts from specified subreddits on Reddit.
 * @param subreddits An array of subreddit names to fetch from.
 * @param postsPerSub The maximum number of posts to fetch per subreddit (default: 25).
 * @returns A promise that resolves to an array of ResearchItem objects.
 */
export async function fetchReddit(
  subreddits: string[] = DEFAULT_SUBREDDITS,
  postsPerSub: number = 25
): Promise<ResearchItem[]> {
  const allResearchItems: ResearchItem[] = [];
  const subredditsToFetch = subreddits ?? DEFAULT_SUBREDDITS;

  for (const subreddit of subredditsToFetch) {
    const url = `https://www.reddit.com/r/${subreddit}/hot.json?limit=${postsPerSub}`;
    const headers = {
      "User-Agent": "PaperclipResearchBot/1.0", // Required by Reddit API
    };

    try {
      const raw = await fetchUrl(url, 15_000, headers);
      const listing: RedditListing = JSON.parse(raw);

      const now = new Date().toISOString();

      for (const child of listing.data.children) {
        const post = child.data;

        // Truncate summary to 500 characters
        const summary = post.selftext.slice(0, 500);
        const permalink = `https://www.reddit.com${post.permalink}`;

        const researchItem: ResearchItem = {
          id: `reddit_${post.created_utc}_${post.author}_${post.title.replace(/\s+/g, '_').substring(0, 50)}`, // Generate a unique ID
          source: "reddit",
          title: post.title,
          summary: summary,
          url: post.url || permalink, // Use post.url if available, otherwise permalink
          authors: [post.author],
          publishedAt: new Date(post.created_utc * 1000).toISOString(),
          category: categorize(post.title, summary),
          tags: extractTags(post.title),
          flaggedForOps: flagForOps(post.title, summary),
          fetchedAt: now,
          relevanceScore: 0, // Default for now
        };
        allResearchItems.push(researchItem);
      }
    } catch (error) {
      console.error(
        `Error fetching Reddit posts from subreddit ${subreddit}:`,
        error
      );
      // Continue to next subreddit even if one fails
    }
  }

  return allResearchItems;
}
