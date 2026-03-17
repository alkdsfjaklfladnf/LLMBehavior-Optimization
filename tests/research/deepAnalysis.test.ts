// tests/research/deepAnalysis.test.ts

import { analyzeItem, analyzeHighScoreItems } from '../../src/research/deepAnalysis';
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

describe('deepAnalysis', () => {
  let mockCreate: jest.Mock;

  // Capture the create mock from the initial Anthropic instantiation at module load time
  beforeAll(() => {
    mockCreate = mockAnthropic.mock.results[0].value.messages.create;
  });

  const createMockItem = (overrides: Partial<ResearchItem> = {}): ResearchItem => ({
    id: 'test-123',
    source: 'arxiv',
    title: 'Test Research Paper',
    summary: 'This is a test summary about AI agents',
    url: 'https://arxiv.org/test',
    authors: ['Test Author'],
    publishedAt: '2024-01-01',
    category: 'new_model',
    tags: ['ai', 'agents'],
    flaggedForOps: false,
    relevanceScore: 85,
    fetchedAt: '2024-01-01T00:00:00Z',
    ...overrides,
  });

  const createMockHighConvictionResponse = (): DeepAnalysis => ({
    digest: 'This is a significant breakthrough for SWH agent capabilities.',
    technicalBreakdown: 'The model uses novel attention mechanisms that could improve our agent reasoning.',
    workflowIntegration: 'Could integrate with Paperclip to enhance Claude tool-calling accuracy.',
    nativeImprovement: 'We could implement similar techniques in our Gemini-based agents.',
    competitiveAnalysis: 'This could give us edge over competitors. GitHub repo has 500 stars.',
    conviction: 95,
  });

  const createMockLowConvictionResponse = () => ({
    digest: 'Interesting but not directly relevant to our stack.',
    technicalBreakdown: 'Standard transformer architecture with no novel improvements.',
    workflowIntegration: 'Does not fit our current workflow needs.',
    nativeImprovement: 'Not worth implementing ourselves.',
    competitiveAnalysis: 'Too late to market, many alternatives exist.',
    conviction: 45,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    // Re-setup mock implementation using the same mockCreate captured in beforeAll
    mockAnthropic.mockImplementation(() => ({
      messages: {
        create: mockCreate,
      },
    }) as any);
  });

  describe('analyzeItem', () => {
    it('should return DeepAnalysis when conviction >= 90', async () => {
      const mockResponse = {
        content: [{
          type: 'text' as const,
          text: JSON.stringify(createMockHighConvictionResponse()),
        }],
      };
      mockCreate.mockResolvedValue(mockResponse);

      const item = createMockItem({ relevanceScore: 85 });
      const result = await analyzeItem(item);

      expect(result).not.toBeNull();
      expect(result?.conviction).toBe(95);
      expect(result?.digest).toBe('This is a significant breakthrough for SWH agent capabilities.');
      expect(result?.workflowIntegration).toContain('Paperclip');
    });

    it('should return null when conviction < 90', async () => {
      const mockResponse = {
        content: [{
          type: 'text' as const,
          text: JSON.stringify(createMockLowConvictionResponse()),
        }],
      };
      mockCreate.mockResolvedValue(mockResponse);

      const item = createMockItem({ relevanceScore: 85 });
      const result = await analyzeItem(item);

      expect(result).toBeNull();
    });

    it('should return null on API error', async () => {
      mockCreate.mockRejectedValue(new Error('API Error'));

      const item = createMockItem();
      const result = await analyzeItem(item);

      expect(result).toBeNull();
    });

    it('should return null on rate limit (429)', async () => {
      const error = new Error('Rate limit') as any;
      error.status = 429;
      mockCreate.mockRejectedValue(error);

      const item = createMockItem();
      const result = await analyzeItem(item);

      expect(result).toBeNull();
    });

    it('should return null on invalid JSON response', async () => {
      const mockResponse = {
        content: [{
          type: 'text' as const,
          text: 'Not valid JSON',
        }],
      };
      mockCreate.mockResolvedValue(mockResponse);

      const item = createMockItem();
      const result = await analyzeItem(item);

      expect(result).toBeNull();
    });

    it('should return null on invalid conviction score', async () => {
      const mockResponse = {
        content: [{
          type: 'text' as const,
          text: JSON.stringify({
            digest: 'Test',
            technicalBreakdown: 'Test',
            workflowIntegration: 'Test',
            nativeImprovement: 'Test',
            competitiveAnalysis: 'Test',
            conviction: 'not a number',
          }),
        }],
      };
      mockCreate.mockResolvedValue(mockResponse);

      const item = createMockItem();
      const result = await analyzeItem(item);

      expect(result).toBeNull();
    });

    it('should return null when response has no content', async () => {
      const mockResponse = {
        content: [],
      };
      mockCreate.mockResolvedValue(mockResponse);

      const item = createMockItem();
      const result = await analyzeItem(item);

      expect(result).toBeNull();
    });

    it('should enforce skepticism - reject items with low relevance', async () => {
      // Even with low conviction, the function properly rejects
      const mockResponse = {
        content: [{
          type: 'text' as const,
          text: JSON.stringify({
            digest: 'Minor improvement',
            technicalBreakdown: 'Incremental change',
            workflowIntegration: 'Minimal impact',
            nativeImprovement: 'Not needed',
            competitiveAnalysis: 'No advantage',
            conviction: 60, // Below threshold
          }),
        }],
      };
      mockCreate.mockResolvedValue(mockResponse);

      const item = createMockItem({ relevanceScore: 30 });
      const result = await analyzeItem(item);

      expect(result).toBeNull();
    });
  });

  describe('analyzeHighScoreItems', () => {
    it('should filter items with relevanceScore >= 80', async () => {
      const mockResponse = {
        content: [{
          type: 'text' as const,
          text: JSON.stringify(createMockHighConvictionResponse()),
        }],
      };
      mockCreate.mockResolvedValue(mockResponse);

      const items: ResearchItem[] = [
        createMockItem({ id: '1', relevanceScore: 85 }),
        createMockItem({ id: '2', relevanceScore: 90 }),
        createMockItem({ id: '3', relevanceScore: 75 }), // Below threshold
        createMockItem({ id: '4', relevanceScore: 60 }), // Below threshold
      ];

      const result = await analyzeHighScoreItems(items);

      // Should process only high-score items (first 2)
      expect(mockCreate).toHaveBeenCalledTimes(2);
      // Should return all 4 items
      expect(result).toHaveLength(4);
    });

    it('should attach deepAnalysis only to items that passed', async () => {
      // First call returns high conviction, second returns low
      const highConvictionResponse = {
        content: [{
          type: 'text' as const,
          text: JSON.stringify(createMockHighConvictionResponse()),
        }],
      };
      const lowConvictionResponse = {
        content: [{
          type: 'text' as const,
          text: JSON.stringify(createMockLowConvictionResponse()),
        }],
      };
      mockCreate
        .mockResolvedValueOnce(highConvictionResponse)
        .mockResolvedValueOnce(lowConvictionResponse);

      const items: ResearchItem[] = [
        createMockItem({ id: '1', relevanceScore: 85 }),
        createMockItem({ id: '2', relevanceScore: 90 }),
      ];

      const result = await analyzeHighScoreItems(items);

      expect(result[0].deepAnalysis).toBeDefined();
      expect(result[0].deepAnalysis?.conviction).toBe(95);
      expect(result[1].deepAnalysis).toBeUndefined(); // Rejected
    });

    it('should process items sequentially', async () => {
      const mockResponse = {
        content: [{
          type: 'text' as const,
          text: JSON.stringify(createMockHighConvictionResponse()),
        }],
      };
      mockCreate.mockResolvedValue(mockResponse);

      const items: ResearchItem[] = [
        createMockItem({ id: '1', relevanceScore: 85 }),
        createMockItem({ id: '2', relevanceScore: 90 }),
      ];

      await analyzeHighScoreItems(items);

      // Verify sequential processing (calls happen one after another)
      expect(mockCreate).toHaveBeenCalledTimes(2);
    });

    it('should handle empty array', async () => {
      const result = await analyzeHighScoreItems([]);
      expect(result).toEqual([]);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('should handle all items below threshold', async () => {
      const items: ResearchItem[] = [
        createMockItem({ id: '1', relevanceScore: 70 }),
        createMockItem({ id: '2', relevanceScore: 60 }),
      ];

      const result = await analyzeHighScoreItems(items);

      expect(result).toHaveLength(2);
      expect(mockCreate).not.toHaveBeenCalled();
      expect(result[0].deepAnalysis).toBeUndefined();
      expect(result[1].deepAnalysis).toBeUndefined();
    });
  });

  describe('system prompt enforcement', () => {
    it('should use skeptical system prompt', async () => {
      const mockResponse = {
        content: [{
          type: 'text' as const,
          text: JSON.stringify(createMockHighConvictionResponse()),
        }],
      };
      mockCreate.mockResolvedValue(mockResponse);

      const item = createMockItem();
      await analyzeItem(item);

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          system: expect.stringContaining('skeptical investment analyst'),
        })
      );
    });

    it('should include SWH stack context in prompt', async () => {
      const mockResponse = {
        content: [{
          type: 'text' as const,
          text: JSON.stringify(createMockHighConvictionResponse()),
        }],
      };
      mockCreate.mockResolvedValue(mockResponse);

      const item = createMockItem();
      await analyzeItem(item);

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          system: expect.stringContaining('Paperclip'),
        })
      );
    });
  });
});
