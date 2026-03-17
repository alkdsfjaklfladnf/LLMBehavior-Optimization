import {
  fetchTwitterProfiles,
  SocialDataAdapter,
  JinaProfileAdapter,
} from '../../../src/research/sources/twitterProfiles';
import * as httpModule from '../../../src/research/http';
import * as configModule from '../../../src/research/config';

jest.mock('../../../src/research/http');
jest.mock('../../../src/research/config');

const mockFetchUrl = httpModule.fetchUrl as jest.MockedFunction<typeof httpModule.fetchUrl>;
const mockGetSourceConfig = configModule.getSourceConfig as jest.MockedFunction<typeof configModule.getSourceConfig>;

// ─── SocialDataAdapter (legacy, kept for backward compat) ───────────────────

const MOCK_SOCIALDATA_RESPONSE = JSON.stringify({
  tweets: [
    {
      id_str: '111111111',
      full_text: 'This is a tweet about a new AI model from profile.',
      created_at: '2024-03-14T12:34:56Z',
      user: { screen_name: 'testuser' },
    },
    {
      id_str: '222222222',
      full_text: 'Another tweet from the same profile about LLMs and tooling.',
      created_at: '2024-03-14T13:00:00Z',
      user: { screen_name: 'testuser' },
    },
  ],
});

const MOCK_EMPTY_RESPONSE = JSON.stringify({ tweets: [] });
const MOCK_MISSING_TWEETS_RESPONSE = JSON.stringify({});

describe('SocialDataAdapter', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    process.env = { ...OLD_ENV, SOCIALDATA_API_KEY: 'test-api-key' };
  });

  afterEach(() => {
    process.env = OLD_ENV;
    mockFetchUrl.mockClear();
  });

  it('throws if SOCIALDATA_API_KEY is not set', () => {
    delete process.env.SOCIALDATA_API_KEY;
    expect(() => new SocialDataAdapter()).toThrow('SOCIALDATA_API_KEY');
  });

  it('fetches tweets and maps to ResearchItems correctly', async () => {
    mockFetchUrl.mockResolvedValue(MOCK_SOCIALDATA_RESPONSE);

    const adapter = new SocialDataAdapter();
    const { tweets } = await adapter.fetchProfileTweets('testuser');

    expect(tweets).toHaveLength(2);
    expect(tweets[0].id).toBe('twitter_profile_testuser_111111111');
    expect(tweets[0].source).toBe('twitter_profiles');
    expect(tweets[0].authors).toEqual(['testuser']);
    expect(tweets[0].publishedAt).toBe('2024-03-14T12:34:56.000Z');
    expect(tweets[0].title).toBe('This is a tweet about a new AI model from profile.');
    expect(tweets[0].summary).toBe('This is a tweet about a new AI model from profile.');

    expect(tweets[1].id).toBe('twitter_profile_testuser_222222222');
  });

  it('truncates title to 80 chars', async () => {
    const longText = 'A'.repeat(100);
    mockFetchUrl.mockResolvedValue(JSON.stringify({
      tweets: [{
        id_str: '999',
        full_text: longText,
        created_at: '2024-03-14T12:00:00Z',
        user: { screen_name: 'testuser' },
      }],
    }));

    const adapter = new SocialDataAdapter();
    const { tweets } = await adapter.fetchProfileTweets('testuser');

    expect(tweets[0].title).toHaveLength(80);
    expect(tweets[0].summary).toHaveLength(100);
  });

  it('calls SocialData API with correct URL and auth header', async () => {
    mockFetchUrl.mockResolvedValue(MOCK_EMPTY_RESPONSE);

    const adapter = new SocialDataAdapter();
    await adapter.fetchProfileTweets('myhandle');

    expect(mockFetchUrl).toHaveBeenCalledWith(
      'https://api.socialdata.tools/twitter/user/myhandle/tweets',
      15_000,
      { Authorization: 'Bearer test-api-key' }
    );
  });

  it('returns empty tweets array for empty response', async () => {
    mockFetchUrl.mockResolvedValue(MOCK_EMPTY_RESPONSE);

    const adapter = new SocialDataAdapter();
    const { tweets } = await adapter.fetchProfileTweets('testuser');

    expect(tweets).toHaveLength(0);
  });

  it('handles missing tweets field gracefully', async () => {
    mockFetchUrl.mockResolvedValue(MOCK_MISSING_TWEETS_RESPONSE);

    const adapter = new SocialDataAdapter();
    const { tweets } = await adapter.fetchProfileTweets('testuser');

    expect(tweets).toHaveLength(0);
  });

  it('handles invalid JSON gracefully', async () => {
    mockFetchUrl.mockResolvedValue('not valid json{{{');

    const adapter = new SocialDataAdapter();
    const { tweets } = await adapter.fetchProfileTweets('testuser');

    expect(tweets).toHaveLength(0);
  });
});

// ─── JinaProfileAdapter ──────────────────────────────────────────────────────

const MOCK_JINA_MARKDOWN = `# @testuser on Twitter

Some profile info here

This is a tweet about a new AI model from profile.
https://twitter.com/testuser/status/111111111

Another tweet from the same profile about LLMs and tooling.
https://twitter.com/testuser/status/222222222
`;

describe('JinaProfileAdapter', () => {
  afterEach(() => {
    mockFetchUrl.mockClear();
  });

  it('fetches from Jina URL without API key', async () => {
    mockFetchUrl.mockResolvedValue(MOCK_JINA_MARKDOWN);

    const adapter = new JinaProfileAdapter();
    await adapter.fetchProfileTweets('testuser');

    expect(mockFetchUrl).toHaveBeenCalledWith(
      'https://r.jina.ai/https://twitter.com/testuser',
      30_000
    );
  });

  it('parses tweets from Jina markdown output', async () => {
    mockFetchUrl.mockResolvedValue(MOCK_JINA_MARKDOWN);

    const adapter = new JinaProfileAdapter();
    const { tweets } = await adapter.fetchProfileTweets('testuser');

    expect(tweets).toHaveLength(2);
    expect(tweets[0].id).toBe('twitter_profile_testuser_111111111');
    expect(tweets[0].source).toBe('twitter_profiles');
    expect(tweets[0].authors).toEqual(['testuser']);
    expect(tweets[0].summary).toBe('This is a tweet about a new AI model from profile.');
    expect(tweets[0].url).toBe('https://twitter.com/testuser/status/111111111');

    expect(tweets[1].id).toBe('twitter_profile_testuser_222222222');
    expect(tweets[1].summary).toBe(
      'Another tweet from the same profile about LLMs and tooling.'
    );
  });

  it('truncates title to 80 chars', async () => {
    const longText = 'A'.repeat(100);
    const markdown = `${longText}\nhttps://twitter.com/testuser/status/999\n`;
    mockFetchUrl.mockResolvedValue(markdown);

    const adapter = new JinaProfileAdapter();
    const { tweets } = await adapter.fetchProfileTweets('testuser');

    expect(tweets[0].title).toHaveLength(80);
    expect(tweets[0].summary).toHaveLength(100);
  });

  it('returns empty array on fetch error', async () => {
    mockFetchUrl.mockRejectedValue(new Error('Network error'));

    const adapter = new JinaProfileAdapter();
    const { tweets } = await adapter.fetchProfileTweets('testuser');

    expect(tweets).toHaveLength(0);
  });

  it('returns empty array when markdown contains no parseable tweets', async () => {
    mockFetchUrl.mockResolvedValue('No tweets here, just some profile info without any status links');

    const adapter = new JinaProfileAdapter();
    const { tweets } = await adapter.fetchProfileTweets('testuser');

    expect(tweets).toHaveLength(0);
  });

  it('deduplicates tweets with the same status ID', async () => {
    const markdown = `
First tweet text here for dedupe test
https://twitter.com/testuser/status/111

First tweet text here for dedupe test
https://twitter.com/testuser/status/111
`;
    mockFetchUrl.mockResolvedValue(markdown);

    const adapter = new JinaProfileAdapter();
    const { tweets } = await adapter.fetchProfileTweets('testuser');

    expect(tweets).toHaveLength(1);
    expect(tweets[0].id).toBe('twitter_profile_testuser_111');
  });

  it('parses x.com status URLs as well as twitter.com', async () => {
    const markdown = `
Tweet about x.com migration
https://x.com/testuser/status/999999
`;
    mockFetchUrl.mockResolvedValue(markdown);

    const adapter = new JinaProfileAdapter();
    const { tweets } = await adapter.fetchProfileTweets('testuser');

    expect(tweets).toHaveLength(1);
    expect(tweets[0].id).toBe('twitter_profile_testuser_999999');
    expect(tweets[0].url).toBe('https://twitter.com/testuser/status/999999');
  });
});

// ─── fetchTwitterProfiles ─────────────────────────────────────────────────────

describe('fetchTwitterProfiles', () => {
  afterEach(() => {
    mockFetchUrl.mockClear();
    mockGetSourceConfig.mockClear();
  });

  describe('with jina adapter', () => {
    beforeEach(() => {
      mockGetSourceConfig.mockReturnValue({
        profiles: ['userA', 'userB'],
        adapterType: 'jina',
        resultsPerProfile: 10,
      });
    });

    it('fetches tweets for all configured profiles', async () => {
      mockFetchUrl.mockResolvedValue(MOCK_JINA_MARKDOWN);

      const items = await fetchTwitterProfiles();

      // 2 tweets × 2 profiles = 4 items (IDs differ by handle)
      expect(items).toHaveLength(4);
      expect(mockFetchUrl).toHaveBeenCalledTimes(2);
    });

    it('deduplicates items with the same id across profiles', async () => {
      mockGetSourceConfig.mockReturnValue({
        profiles: ['userA', 'userA'],
        adapterType: 'jina',
        resultsPerProfile: 10,
      });

      const singleTweetMarkdown = `
Duplicate tweet text here to test dedup
https://twitter.com/userA/status/123456789
`;
      mockFetchUrl.mockResolvedValue(singleTweetMarkdown);

      const items = await fetchTwitterProfiles();

      // Same profile called twice → same id twitter_profile_userA_123456789 → deduped to 1
      expect(items).toHaveLength(1);
      expect(items[0].id).toBe('twitter_profile_userA_123456789');
    });

    it('field mapping: id format, authors, source', async () => {
      mockGetSourceConfig.mockReturnValue({
        profiles: ['testhandle'],
        adapterType: 'jina',
        resultsPerProfile: 5,
      });
      mockFetchUrl.mockResolvedValue(MOCK_JINA_MARKDOWN);

      const items = await fetchTwitterProfiles();

      expect(items[0].id).toMatch(/^twitter_profile_testhandle_/);
      expect(items[0].authors).toEqual(['testhandle']);
      expect(items[0].source).toBe('twitter_profiles');
    });

    it('continues to next profile if one fails', async () => {
      mockFetchUrl
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce(MOCK_JINA_MARKDOWN);

      const items = await fetchTwitterProfiles();

      // First profile failed (0 items), second succeeded (2 items)
      expect(items).toHaveLength(2);
    });
  });

  describe('with socialdata adapter', () => {
    const OLD_ENV = process.env;

    beforeEach(() => {
      process.env = { ...OLD_ENV, SOCIALDATA_API_KEY: 'test-api-key' };
      mockGetSourceConfig.mockReturnValue({
        profiles: ['userA', 'userB'],
        adapterType: 'socialdata',
        resultsPerProfile: 10,
      });
    });

    afterEach(() => {
      process.env = OLD_ENV;
    });

    it('fetches tweets for all configured profiles', async () => {
      mockFetchUrl.mockResolvedValue(MOCK_SOCIALDATA_RESPONSE);

      const items = await fetchTwitterProfiles();

      // 2 tweets × 2 profiles = 4 items
      expect(items).toHaveLength(4);
      expect(mockFetchUrl).toHaveBeenCalledTimes(2);
    });
  });
});
