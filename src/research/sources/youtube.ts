import { ResearchItem } from "../types";
import { categorize, extractTags, flagForOps } from "../categorizer";
import { fetchUrl } from "../http";
import { XMLParser } from "fast-xml-parser";

// Interfaces for YouTube RSS feed structure
interface YoutubeFeedEntry {
  id: string;
  "yt:videoId": {
    "#text": string;
  };
  "yt:channelId": string;
  title: {
    "#text": string;
  };
  link: {
    "@_href": string;
  };
  author: {
    name: {
      "#text": string;
    };
    uri: string;
  };
  published: {
    "#text": string;
  };
  updated: string;
  "media:group": {
    "media:title": {
      "#text": string;
    };
    "media:content": {
      "@_url": string;
      "@_type": string;
      "@_width": string;
      "@_height": string;
    };
    "media:thumbnail": {
      "@_url": string;
      "@_height": string;
      "@_width": string;
    };
    "media:description": {
      "#text": string;
    };
    "media:community": {
      "media:starRating": {
        "@_count": string;
        "@_average": string;
        "@_min": string;
        "@_max": string;
      };
      "media:statistics": {
        "@_views": string;
      };
    };
  };
}

interface YoutubeFeed {
  feed: {
    entry?: YoutubeFeedEntry | YoutubeFeedEntry[]; // can be single entry or array
  };
}

/**
 * Fetches videos from specified YouTube channel RSS feeds.
 * @param channelIds An array of YouTube channel IDs to fetch from.
 * @param maxAgeHours Optional: Maximum age of videos in hours to include (default: 48).
 * @returns A promise that resolves to an array of ResearchItem objects.
 */
export async function fetchYouTube(
  channelIds: string[],
  maxAgeHours: number = 48
): Promise<ResearchItem[]> {
  const allResearchItems: ResearchItem[] = [];
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    alwaysCreateTextNode: true,
  });

  const cutoffDate = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000);

  for (const channelId of channelIds) {
    const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;

    try {
      // YouTube RSS feeds do not typically require a User-Agent, but it's good practice.
      // However, fetchUrl only takes timeout and then headers.
      const rawXml = await fetchUrl(url, 15_000, {
        "User-Agent": "PaperclipResearchBot/1.0",
      });
      const parsedFeed: YoutubeFeed = parser.parse(rawXml);

      let entries: YoutubeFeedEntry[] = [];
      if (parsedFeed.feed && parsedFeed.feed.entry) {
        entries = Array.isArray(parsedFeed.feed.entry)
          ? parsedFeed.feed.entry
          : [parsedFeed.feed.entry];
      }

      const now = new Date().toISOString();

      for (const entry of entries) {
        const publishedDate = new Date(entry.published["#text"]);

        if (publishedDate < cutoffDate) {
          continue; // Skip old videos
        }

        const title = entry.title["#text"];
        const summary = (entry["media:group"]["media:description"]["#text"] || "").slice(0, 500); // Truncate
        const videoUrl = entry.link["@_href"];
        const channelName = entry.author.name["#text"];

        const researchItem: ResearchItem = {
          id: `youtube_${entry["yt:videoId"]["#text"]}`,
          source: "youtube",
          title,
          summary,
          url: videoUrl,
          authors: [channelName],
          publishedAt: entry.published["#text"],
          category: categorize(title, summary),
          tags: extractTags(title),
          flaggedForOps: flagForOps(title, summary),
          fetchedAt: now,
          relevanceScore: 0,
        };
        allResearchItems.push(researchItem);
      }
    } catch (error) {
      console.error(
        `Error fetching YouTube feed for channel ${channelId}:`,
        error
      );
      // Continue to next channel even if one fails
    }
  }

  return allResearchItems;
}
