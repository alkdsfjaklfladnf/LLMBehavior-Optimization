import { ResearchItem } from '../types';
import { categorize, extractTags, flagForOps } from '../categorizer';
import { fetchUrl } from '../http';
import { getSourceConfig } from '../config';

interface SocialDataTweet {
  id_str: string;
  full_text: string;
  created_at: string;
  user: {
    screen_name: string;
  };
}

interface SocialDataResponse {
  tweets?: SocialDataTweet[];
}

interface TwitterProfilesConfig {
  profiles: string[];
  adapterType: 'socialdata';
  resultsPerProfile: number;
}

export interface TwitterProfileAdapter {
  fetchProfileTweets(
    handle: string,
    options?: { limit?: number }
  ): Promise<{ tweets: ResearchItem[]; nextCursor?: string }>;
}

export class SocialDataAdapter implements TwitterProfileAdapter {
  private readonly apiKey: string;

  constructor() {
    const key = process.env.SOCIALDATA_API_KEY;
    if (!key) {
      throw new Error('SOCIALDATA_API_KEY environment variable is not set');
    }
    this.apiKey = key;
  }

  async fetchProfileTweets(
    handle: string,
    _options?: { limit?: number }
  ): Promise<{ tweets: ResearchItem[]; nextCursor?: string }> {
    const url = `https://api.socialdata.tools/twitter/user/${encodeURIComponent(handle)}/tweets`;
    const now = new Date().toISOString();

    const raw = await fetchUrl(url, 15_000, {
      Authorization: `Bearer ${this.apiKey}`,
    });

    let parsed: SocialDataResponse;
    try {
      parsed = JSON.parse(raw) as SocialDataResponse;
    } catch {
      return { tweets: [] };
    }

    const tweets = parsed.tweets ?? [];
    const items: ResearchItem[] = tweets.map((tweet) => {
      const title =
        tweet.full_text.length > 80
          ? tweet.full_text.slice(0, 80)
          : tweet.full_text;
      const summary = tweet.full_text;
      return {
        id: `twitter_profile_${handle}_${tweet.id_str}`,
        source: 'twitter_profiles' as const,
        title,
        summary,
        url: `https://twitter.com/${handle}/status/${tweet.id_str}`,
        authors: [handle],
        publishedAt: new Date(tweet.created_at).toISOString(),
        category: categorize(title, summary),
        tags: extractTags(title),
        flaggedForOps: flagForOps(title, summary),
        relevanceScore: 0,
        fetchedAt: now,
      };
    });

    return { tweets: items };
  }
}

export async function fetchTwitterProfiles(
  _dateFilter?: string
): Promise<ResearchItem[]> {
  const config = getSourceConfig<TwitterProfilesConfig>('twitter_profiles');
  const adapter = new SocialDataAdapter();
  const seen = new Set<string>();
  const all: ResearchItem[] = [];

  for (const handle of config.profiles) {
    try {
      const { tweets } = await adapter.fetchProfileTweets(handle, {
        limit: config.resultsPerProfile,
      });
      for (const item of tweets) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          all.push(item);
        }
      }
    } catch (err) {
      console.error(`Failed to fetch tweets for profile @${handle}:`, err);
    }
  }

  return all;
}
