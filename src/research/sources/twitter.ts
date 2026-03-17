import { exec } from "child_process";
import { ResearchItem } from "../types";
import { categorize, extractTags, flagForOps } from "../categorizer";
import { fetchUrl } from "../http";
import { getSourceConfig, getQueriesForSource } from "../config";

interface TwitterConfig {
  engine: string;
  resultsPerQuery: number;
}

/**
 * Fetches tweets using the Bird CLI or Jina AI as a fallback.
 * Uses config-driven parameters from config.json.
 */
export async function fetchTwitter(): Promise<ResearchItem[]> {
  const config = getSourceConfig<TwitterConfig>("twitter");
  const limit = config.resultsPerQuery;
  const keywords = getQueriesForSource("twitter");
  
  // If no keywords configured for twitter, use default
  const searchKeywords = keywords.length > 0 ? keywords : ["AI", "LLM"];
  
  const now = new Date().toISOString();
  const allTweets: ResearchItem[] = [];

  for (const keyword of searchKeywords) {
    try {
      // First, try to use the bird CLI
      const query = `"${keyword}"`;
      const command = `bird search ${query} -n ${limit}`;
      
      const birdOutput = await new Promise<string>((resolve, reject) => {
        exec(command, (error, stdout, stderr) => {
          if (error) {
            console.warn(`Bird CLI not available or failed for query "${keyword}", falling back to Jina. Error: ${error.message}`);
            resolve(""); // Resolve with empty string to trigger fallback
            return;
          }
          if (stderr) {
            console.warn(`Bird CLI stderr for query "${keyword}": ${stderr}`);
          }
          resolve(stdout);
        });
      });

      if (birdOutput) {
        const tweets = JSON.parse(birdOutput);
        for (const tweet of tweets) {
          const title = tweet.text.slice(0, 80) + (tweet.text.length > 80 ? "..." : "");
          const summary = tweet.text;
          const researchItem: ResearchItem = {
            id: `twitter_${tweet.tweet_id}`,
            source: "twitter",
            title,
            summary,
            url: tweet.url,
            authors: [tweet.author_name],
            publishedAt: new Date(tweet.created_at).toISOString(),
            category: categorize(title, summary),
            tags: extractTags(title),
            flaggedForOps: flagForOps(title, summary),
            fetchedAt: now,
            relevanceScore: 0,
          };
          allTweets.push(researchItem);
        }
      } else {
        // Fallback to Jina AI
        const jinaUrl = `https://r.jina.ai/https://x.com/search?q=${encodeURIComponent(keyword)}`;
        const jinaOutput = await fetchUrl(jinaUrl);
        const sections = jinaOutput.split("## ").filter(s => s.trim());
        for (const section of sections) {
          const lines = section.split('\n');
          const title = lines[0].trim();
          const summary = lines.slice(1).join('\n').trim();
          if (!title || !summary) continue;

          const researchItem: ResearchItem = {
            id: `twitter_jina_${title.replace(/\s+/g, '_')}`,
            source: "twitter",
            title,
            summary,
            url: jinaUrl,
            authors: ["Jina AI Fallback"],
            publishedAt: now,
            category: categorize(title, summary),
            tags: extractTags(title),
            flaggedForOps: flagForOps(title, summary),
            fetchedAt: now,
            relevanceScore: 0,
          };
          allTweets.push(researchItem);
        }
      }
    } catch (err) {
      console.error(`Failed to fetch tweets for keyword "${keyword}":`, err);
    }
  }

  return allTweets;
}
