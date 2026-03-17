// tests/research/tweetScorer.test.ts

import {
  scoreTweetsTier1,
  scoreTweetsTier2,
  scoreTwitterItems,
  TweetTier,
  ScoredItem,
} from '../../src/research/tweetScorer';
import { ResearchItem, DeepAnalysis } from '../../src/research/types';

// Mock the Anthropic SDK
jest.mock('@anthropic-ai/sdk', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      messages: {
        create: jest.fn(),
      },
    })),
  };
});

import Anthropic from '@anthropic-ai/sdk';
const mockAnthropic = Anthropic as jest.MockedClass<typeof Anthropic>;

describe('tweetScorer', () => {
  let mockCreate: jest.Mock;

  beforeAll(() => {
    // Capture the create mock from the Anthropic instance created at module load time
    mockCreate = mockAnthropic.mock.results[0].value.messages.create;
  });

  const createMockItem = (overrides: Partial<ResearchItem> = {}): ResearchItem => ({
    id: 'tweet-123',
    source: 'twitter',
    title: 'Test Tweet',
    summary: 'This tweet is about AI agents',
    url: 'https://twitter.com/user/status/123',
    authors: ['@user'],
    publishedAt: '2024-01-01',
    category: 'new_model',
    tags: ['ai', 'agents'],
    flaggedForOps: false,
    relevanceScore: 0,
    fetchedAt: '2024-01-01T00:00:00Z',
    ...overrides,
  });

  const createMockDeepAnalysis = (): DeepAnalysis => ({
    digest: 'Significant breakthrough for SWH agent capabilities.',
    technicalBreakdown: 'Novel attention mechanisms for agent reasoning.',
    workflowIntegration: 'Could integrate with Paperclip to enhance Claude tool-calling.',
    nativeImprovement: 'We could implement similar techniques in our agents.',
    competitiveAnalysis: 'Gives us edge over competitors.',
    conviction: 92,
  });

  const makeTier1Response = (classifications: Array<{ id: string; tier: TweetTier; score: number; reason: string }>) => ({
    content: [{
      type: 'text' as const,
      text: JSON.stringify(classifications),
    }],
  });

  const makeTier2Response = (analysis: DeepAnalysis) => ({
    content: [{
      type: 'text' as const,
      text: JSON.stringify(analysis),
    }],
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockAnthropic.mockImplementation(() => ({
      messages: {
        create: mockCreate,
      },
    }) as unknown as Anthropic);
  });

  // ─── scoreTweetsTier1 ───────────────────────────────────────────────────────

  describe('scoreTweetsTier1', () => {
    it('returns empty array for empty input', async () => {
      const result = await scoreTweetsTier1([]);
      expect(result).toEqual([]);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('returns ScoredItems with correct tiers from LLM response', async () => {
      const items = [
        createMockItem({ id: 'a', title: 'GPT-5 release' }),
        createMockItem({ id: 'b', title: 'Random meme' }),
        createMockItem({ id: 'c', title: 'Kind of relevant' }),
      ];

      mockCreate.mockResolvedValue(makeTier1Response([
        { id: 'a', tier: 'signal', score: 0.9, reason: 'Major model release' },
        { id: 'b', tier: 'clickbait', score: 0.1, reason: 'Irrelevant meme' },
        { id: 'c', tier: 'noise', score: 0.5, reason: 'Low relevance' },
      ]));

      const result = await scoreTweetsTier1(items);

      expect(result).toHaveLength(3);
      expect(result[0].tweetScore.tier).toBe('signal');
      expect(result[0].tweetScore.score).toBe(0.9);
      expect(result[0].tweetScore.reason).toBe('Major model release');
      expect(result[1].tweetScore.tier).toBe('clickbait');
      expect(result[1].tweetScore.score).toBe(0.1);
      expect(result[2].tweetScore.tier).toBe('noise');
      expect(result[2].tweetScore.score).toBe(0.5);
    });

    it('attaches original item fields to ScoredItem', async () => {
      const item = createMockItem({ id: 'x', title: 'Claude 4 Announced' });

      mockCreate.mockResolvedValue(makeTier1Response([
        { id: 'x', tier: 'signal', score: 0.95, reason: 'Direct relevance' },
      ]));

      const result = await scoreTweetsTier1([item]);
      expect(result[0].id).toBe('x');
      expect(result[0].title).toBe('Claude 4 Announced');
      expect(result[0].tweetScore).toBeDefined();
    });

    it('falls back to noise if item not in LLM response', async () => {
      const items = [
        createMockItem({ id: 'known' }),
        createMockItem({ id: 'unknown' }),
      ];

      mockCreate.mockResolvedValue(makeTier1Response([
        { id: 'known', tier: 'signal', score: 0.8, reason: 'Relevant' },
        // 'unknown' not in response
      ]));

      const result = await scoreTweetsTier1(items);
      const unknownItem = result.find(r => r.id === 'unknown');
      expect(unknownItem?.tweetScore.tier).toBe('noise');
      expect(unknownItem?.tweetScore.reason).toBe('Not classified by Tier 1');
    });

    it('falls back to noise for all items when API returns invalid response', async () => {
      const items = [createMockItem({ id: '1' }), createMockItem({ id: '2' })];
      mockCreate.mockResolvedValue({ content: [] });

      const result = await scoreTweetsTier1(items);
      expect(result).toHaveLength(2);
      result.forEach(r => {
        expect(r.tweetScore.tier).toBe('noise');
      });
    });

    it('falls back to noise for all items when JSON parse fails', async () => {
      const items = [createMockItem({ id: '1' })];
      mockCreate.mockResolvedValue({
        content: [{ type: 'text', text: 'not valid json at all' }],
      });

      const result = await scoreTweetsTier1(items);
      expect(result[0].tweetScore.tier).toBe('noise');
      expect(result[0].tweetScore.reason).toBe('Tier 1 parse failed');
    });

    it('falls back to noise for all items on API error', async () => {
      const items = [createMockItem({ id: '1' }), createMockItem({ id: '2' })];
      mockCreate.mockRejectedValue(new Error('Network error'));

      const result = await scoreTweetsTier1(items);
      expect(result).toHaveLength(2);
      result.forEach(r => {
        expect(r.tweetScore.tier).toBe('noise');
        expect(r.tweetScore.reason).toBe('Tier 1 API error');
      });
    });

    it('splits batches for > 50 items and makes multiple API calls', async () => {
      const items = Array.from({ length: 60 }, (_, i) =>
        createMockItem({ id: `tweet-${i}` })
      );

      // Return correct classifications for each batch
      const batch1Response = makeTier1Response(
        items.slice(0, 50).map(item => ({
          id: item.id,
          tier: 'signal' as TweetTier,
          score: 0.8,
          reason: 'Relevant',
        }))
      );
      const batch2Response = makeTier1Response(
        items.slice(50).map(item => ({
          id: item.id,
          tier: 'noise' as TweetTier,
          score: 0.4,
          reason: 'Low relevance',
        }))
      );

      mockCreate
        .mockResolvedValueOnce(batch1Response)
        .mockResolvedValueOnce(batch2Response);

      const result = await scoreTweetsTier1(items);

      expect(mockCreate).toHaveBeenCalledTimes(2);
      expect(result).toHaveLength(60);
      // First 50 → signal, last 10 → noise
      expect(result[0].tweetScore.tier).toBe('signal');
      expect(result[59].tweetScore.tier).toBe('noise');
    });

    it('handles exactly 50 items in a single batch', async () => {
      const items = Array.from({ length: 50 }, (_, i) =>
        createMockItem({ id: `tweet-${i}` })
      );
      mockCreate.mockResolvedValue(makeTier1Response(
        items.map(item => ({ id: item.id, tier: 'noise' as TweetTier, score: 0.4, reason: 'ok' }))
      ));

      const result = await scoreTweetsTier1(items);
      expect(mockCreate).toHaveBeenCalledTimes(1);
      expect(result).toHaveLength(50);
    });

    it('handles 51 items across two batches', async () => {
      const items = Array.from({ length: 51 }, (_, i) =>
        createMockItem({ id: `tweet-${i}` })
      );
      const allClassifications = items.map(item => ({
        id: item.id,
        tier: 'signal' as TweetTier,
        score: 0.8,
        reason: 'ok',
      }));

      mockCreate
        .mockResolvedValueOnce(makeTier1Response(allClassifications.slice(0, 50)))
        .mockResolvedValueOnce(makeTier1Response(allClassifications.slice(50)));

      const result = await scoreTweetsTier1(items);
      expect(mockCreate).toHaveBeenCalledTimes(2);
      expect(result).toHaveLength(51);
    });
  });

  // ─── scoreTweetsTier2 ───────────────────────────────────────────────────────

  describe('scoreTweetsTier2', () => {
    const createScoredItem = (tier: TweetTier, overrides: Partial<ResearchItem> = {}): ScoredItem => ({
      ...createMockItem(overrides),
      tweetScore: { tier, score: tier === 'signal' ? 0.8 : 0.3, reason: 'test' },
    });

    it('returns empty array for empty input', async () => {
      const result = await scoreTweetsTier2([]);
      expect(result).toEqual([]);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('only calls LLM for signal items', async () => {
      const items: ScoredItem[] = [
        createScoredItem('signal', { id: 'sig1' }),
        createScoredItem('noise', { id: 'noise1' }),
        createScoredItem('clickbait', { id: 'click1' }),
        createScoredItem('signal', { id: 'sig2' }),
      ];

      mockCreate.mockResolvedValue(makeTier2Response(createMockDeepAnalysis()));

      const result = await scoreTweetsTier2(items);

      // Only 2 signal items → 2 LLM calls
      expect(mockCreate).toHaveBeenCalledTimes(2);
      expect(result).toHaveLength(4);
    });

    it('sets relevanceScore to 0 for non-signal items', async () => {
      const items: ScoredItem[] = [
        createScoredItem('noise', { id: 'n1', relevanceScore: 50 }),
        createScoredItem('clickbait', { id: 'c1', relevanceScore: 70 }),
      ];

      const result = await scoreTweetsTier2(items);

      expect(mockCreate).not.toHaveBeenCalled();
      expect(result[0].relevanceScore).toBe(0);
      expect(result[1].relevanceScore).toBe(0);
    });

    it('fills deepAnalysis and sets relevanceScore = conviction for signal items', async () => {
      const item = createScoredItem('signal', { id: 'sig1' });
      const analysis = createMockDeepAnalysis(); // conviction: 92

      mockCreate.mockResolvedValue(makeTier2Response(analysis));

      const result = await scoreTweetsTier2([item]);

      expect(result[0].deepAnalysis).toEqual(analysis);
      expect(result[0].relevanceScore).toBe(92);
    });

    it('strips tweetScore from returned ResearchItem', async () => {
      const item = createScoredItem('signal', { id: 'sig1' });
      mockCreate.mockResolvedValue(makeTier2Response(createMockDeepAnalysis()));

      const result = await scoreTweetsTier2([item]);

      expect((result[0] as ScoredItem).tweetScore).toBeUndefined();
    });

    it('strips tweetScore from non-signal items too', async () => {
      const item = createScoredItem('noise', { id: 'n1' });

      const result = await scoreTweetsTier2([item]);

      expect((result[0] as ScoredItem).tweetScore).toBeUndefined();
    });

    it('handles Tier 2 API error gracefully (returns item without deepAnalysis)', async () => {
      const item = createScoredItem('signal', { id: 'sig1' });
      mockCreate.mockRejectedValue(new Error('API Error'));

      const result = await scoreTweetsTier2([item]);

      expect(result).toHaveLength(1);
      expect(result[0].deepAnalysis).toBeUndefined();
    });

    it('handles Tier 2 invalid JSON response gracefully', async () => {
      const item = createScoredItem('signal', { id: 'sig1' });
      mockCreate.mockResolvedValue({
        content: [{ type: 'text', text: 'not json' }],
      });

      const result = await scoreTweetsTier2([item]);

      expect(result).toHaveLength(1);
      expect(result[0].deepAnalysis).toBeUndefined();
    });

    it('handles empty content response for signal item', async () => {
      const item = createScoredItem('signal', { id: 'sig1' });
      mockCreate.mockResolvedValue({ content: [] });

      const result = await scoreTweetsTier2([item]);

      expect(result).toHaveLength(1);
      expect(result[0].deepAnalysis).toBeUndefined();
    });

    it('uses Sonnet model for Tier 2 calls', async () => {
      const item = createScoredItem('signal', { id: 'sig1' });
      mockCreate.mockResolvedValue(makeTier2Response(createMockDeepAnalysis()));

      await scoreTweetsTier2([item]);

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'claude-sonnet-4-6' })
      );
    });
  });

  // ─── scoreTwitterItems (full pipeline) ─────────────────────────────────────

  describe('scoreTwitterItems', () => {
    it('returns empty array for empty input', async () => {
      const result = await scoreTwitterItems([]);
      expect(result).toEqual([]);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('runs full pipeline: Tier 1 then Tier 2', async () => {
      const items = [
        createMockItem({ id: 'sig', title: 'Signal tweet' }),
        createMockItem({ id: 'nse', title: 'Noise tweet' }),
      ];

      // Tier 1 response: 1 signal, 1 noise
      const tier1Response = makeTier1Response([
        { id: 'sig', tier: 'signal', score: 0.85, reason: 'Relevant' },
        { id: 'nse', tier: 'noise', score: 0.4, reason: 'Low relevance' },
      ]);

      const analysis = createMockDeepAnalysis(); // conviction: 92

      // First call = Tier 1, second call = Tier 2 (only for signal)
      mockCreate
        .mockResolvedValueOnce(tier1Response)
        .mockResolvedValueOnce(makeTier2Response(analysis));

      const result = await scoreTwitterItems(items);

      // 1 Tier 1 call + 1 Tier 2 call (only signal) = 2 total
      expect(mockCreate).toHaveBeenCalledTimes(2);
      expect(result).toHaveLength(2);

      const signalResult = result.find(r => r.id === 'sig');
      const noiseResult = result.find(r => r.id === 'nse');

      expect(signalResult?.deepAnalysis).toBeDefined();
      expect(signalResult?.relevanceScore).toBe(92);
      expect(noiseResult?.deepAnalysis).toBeUndefined();
      expect(noiseResult?.relevanceScore).toBe(0);
    });

    it('processes batch splitting in full pipeline for > 50 items', async () => {
      const items = Array.from({ length: 60 }, (_, i) =>
        createMockItem({ id: `t${i}` })
      );

      // Tier 1: batch 1 (50 items) → all signal, batch 2 (10 items) → all noise
      const batch1 = makeTier1Response(
        items.slice(0, 50).map(it => ({ id: it.id, tier: 'signal' as TweetTier, score: 0.8, reason: 'ok' }))
      );
      const batch2 = makeTier1Response(
        items.slice(50).map(it => ({ id: it.id, tier: 'noise' as TweetTier, score: 0.4, reason: 'low' }))
      );

      // Tier 2: 50 signal items → 50 individual calls
      const tier2Analysis = createMockDeepAnalysis();
      mockCreate
        .mockResolvedValueOnce(batch1)    // Tier 1 batch 1
        .mockResolvedValueOnce(batch2)    // Tier 1 batch 2
        .mockResolvedValue(makeTier2Response(tier2Analysis)); // Tier 2 (50 calls)

      const result = await scoreTwitterItems(items);

      // 2 Tier 1 calls + 50 Tier 2 calls = 52 total
      expect(mockCreate).toHaveBeenCalledTimes(52);
      expect(result).toHaveLength(60);

      // First 50 → signal with deepAnalysis
      result.slice(0, 50).forEach(r => {
        expect(r.deepAnalysis).toBeDefined();
        expect(r.relevanceScore).toBe(92);
      });

      // Last 10 → noise with relevanceScore: 0
      result.slice(50).forEach(r => {
        expect(r.deepAnalysis).toBeUndefined();
        expect(r.relevanceScore).toBe(0);
      });
    });

    it('handles all items being noise (Tier 2 never called)', async () => {
      const items = [createMockItem({ id: 'n1' }), createMockItem({ id: 'n2' })];
      mockCreate.mockResolvedValue(makeTier1Response([
        { id: 'n1', tier: 'noise', score: 0.4, reason: 'Low' },
        { id: 'n2', tier: 'clickbait', score: 0.1, reason: 'Clickbait' },
      ]));

      const result = await scoreTwitterItems(items);

      // Only 1 Tier 1 call, 0 Tier 2 calls
      expect(mockCreate).toHaveBeenCalledTimes(1);
      expect(result).toHaveLength(2);
      result.forEach(r => expect(r.relevanceScore).toBe(0));
    });

    it('uses Haiku for Tier 1 and Sonnet for Tier 2', async () => {
      const items = [createMockItem({ id: 'sig' })];

      mockCreate
        .mockResolvedValueOnce(makeTier1Response([
          { id: 'sig', tier: 'signal', score: 0.9, reason: 'ok' },
        ]))
        .mockResolvedValueOnce(makeTier2Response(createMockDeepAnalysis()));

      await scoreTwitterItems(items);

      const calls = mockCreate.mock.calls;
      expect(calls[0][0]).toMatchObject({ model: 'claude-haiku-4-5-20251001' });
      expect(calls[1][0]).toMatchObject({ model: 'claude-sonnet-4-6' });
    });
  });
});
