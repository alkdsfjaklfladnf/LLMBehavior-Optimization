import { fetchTwitterProfiles, SocialDataAdapter } from '../../../src/research/sources/twitterProfiles';
import * as httpModule from '../../../src/research/http';
import * as configModule from '../../../src/research/config';

jest.mock('../../../src/research/http');
jest.mock('../../../src/research/config');

const mockFetchUrl = httpModule.fetchUrl as jest.MockedFunction<typeof httpModule.fetchUrl>;
const mockGetSourceConfig = configModule.getSourceConfig as jest.MockedFunction<typeof configModule.getSourceConfig>;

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

    // id format: twitter_profile_{handle}_{id_str}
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

describe('fetchTwitterProfiles', () => {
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
    mockFetchUrl.mockClear();
    mockGetSourceConfig.mockClear();
  });

  it('fetches tweets for all configured profiles', async () => {
    mockFetchUrl.mockResolvedValue(MOCK_SOCIALDATA_RESPONSE);

    const items = await fetchTwitterProfiles();

    // 2 tweets × 2 profiles = 4 items
    expect(items).toHaveLength(4);
    expect(mockFetchUrl).toHaveBeenCalledTimes(2);
  });

  it('deduplicates items with the same id across profiles', async () => {
    // Both calls return the same tweet id_str
    const dupeResponse = JSON.stringify({
      tweets: [
        {
          id_str: 'DUPE123',
          full_text: 'Duplicate tweet text',
          created_at: '2024-03-14T12:00:00Z',
          user: { screen_name: 'userA' },
        },
      ],
    });

    // First call: userA  ->  id = twitter_profile_userA_DUPE123
    // Second call: userB ->  id = twitter_profile_userB_DUPE123  (different id!)
    // They are NOT actually dupes in this design, but let's test true dupes by
    // having the same profile appear twice and the same id produced.
    mockGetSourceConfig.mockReturnValue({
      profiles: ['userA', 'userA'],
      adapterType: 'socialdata',
      resultsPerProfile: 10,
    });

    mockFetchUrl.mockResolvedValue(dupeResponse);

    const items = await fetchTwitterProfiles();

    // The same profile called twice would produce the same id twice → deduplicated to 1
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe('twitter_profile_userA_DUPE123');
  });

  it('field mapping: id format, authors, publishedAt ISO', async () => {
    mockGetSourceConfig.mockReturnValue({
      profiles: ['testhandle'],
      adapterType: 'socialdata',
      resultsPerProfile: 5,
    });
    mockFetchUrl.mockResolvedValue(MOCK_SOCIALDATA_RESPONSE);

    const items = await fetchTwitterProfiles();

    expect(items[0].id).toMatch(/^twitter_profile_testhandle_/);
    expect(items[0].authors).toEqual(['testhandle']);
    expect(items[0].publishedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('continues to next profile if one fails', async () => {
    mockFetchUrl
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce(MOCK_SOCIALDATA_RESPONSE);

    const items = await fetchTwitterProfiles();

    // First profile failed (0 items), second succeeded (2 items)
    expect(items).toHaveLength(2);
  });
});
