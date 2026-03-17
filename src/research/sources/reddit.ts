import { ResearchItem } from "../types";
import { categorize, extractTags, flagForOps } from "../categorizer";
import { fetchUrl } from "../http";
import { getSourceConfig } from "../config";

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

interface RedditConfig {
  subreddits: string[];
  postsPerSub: number;
}

/**
 * Fetches posts from specified subreddits on Reddit.
 * Uses config-driven parameters from config.json.
 */
export async function fetchReddit(): Promise<ResearchItem[]> {
  const config = getSourceConfig<RedditConfig>("reddit");
  const subreddits = config.subreddits;
  const postsPerSub = config.postsPerSub;
  
  const allResearchItems: ResearchItem[] = [];

  for (const subreddit of subreddits) {
    const cleanSubreddit = subreddit.replace(/^r\//, "");
    const url = `https://www.reddit.com/r/${cleanSubreddit}/hot.json?limit=${postsPerSub}`;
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
