// tests/research/config.test.ts

import * as path from 'path';

// Mock fs *before* anything tries to import it (e.g., config.ts)
// This must be at the very top of the file, before any imports that might use 'fs'
jest.mock('fs', () => ({
  readFileSync: jest.fn(),
}));

const mockFs = require('fs') as jest.Mocked<typeof import('fs')>;

import {
  SearchDirection,
  SourceConfig,
  SearchConfig,
  loadSearchConfig,
  getActiveDirections,
  getQueriesForSource,
  getSourceConfig,
  reloadConfig,
  clearConfigCache,
} from '../../src/research/config';


describe('Config Loader', () => {
  const CONFIG_FILE_PATH = path.join(process.cwd(), 'data', 'research', 'search-config.json');

  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules(); // Ensure a fresh module import for each test

    // Clear the config cache instead of reloading (which would also read the file)
    clearConfigCache();

    // Re-mock readFileSync for each test from the mocked 'fs'
    mockFs.readFileSync.mockReset();
  });

  // Helper to set mock config content
  const setMockConfig = (content: any) => {
    mockFs.readFileSync.mockReturnValue(JSON.stringify(content));
  };


  describe('loadSearchConfig', () => {
    it('should load a valid config successfully', () => {
      const validConfig: SearchConfig = {
        directions: [{
          name: 'Test Direction',
          description: 'A test direction.',
          keywords: ['test', 'config'],
          sources: ['huggingface'],
          active: true,
        }],
        sources: {
          huggingface: {
            limit: 5
          },
        },
      };
      setMockConfig(validConfig); // Set mock
      const config = loadSearchConfig(); // Explicitly call loadSearchConfig
      expect(config).toEqual(validConfig);
      expect(mockFs.readFileSync).toHaveBeenCalledWith(CONFIG_FILE_PATH, 'utf-8');
    });

    it('should throw an error if config file is missing', () => {
      mockFs.readFileSync.mockImplementation(() => {
        const error: any = new Error('File not found');
        error.code = 'ENOENT';
        throw error;
      });
      expect(() => loadSearchConfig()).toThrowError(`Config validation error: config file not found at ${CONFIG_FILE_PATH}`);
    });

    it('should throw an error if config file has invalid JSON', () => {
      mockFs.readFileSync.mockReturnValue('invalid json');
      expect(() => loadSearchConfig()).toThrowError('Config validation error: invalid JSON in config file');
    });

    it('should throw an error if "directions" is missing', () => {
      setMockConfig({
        sources: {
          huggingface: { limit: 5 }
        }
      });
      expect(() => loadSearchConfig()).toThrowError("Config validation error: 'directions' must be a non-empty array.");
    });

    it('should throw an error if "directions" is an empty array', () => {
      setMockConfig({
        directions: [],
        sources: {
          huggingface: { limit: 5 }
        }
      });
      expect(() => loadSearchConfig()).toThrowError("Config validation error: 'directions' array cannot be empty.");
    });

    it('should throw an error if a direction is missing "name"', () => {
      setMockConfig({
        directions: [{
          description: 'A test direction.',
          keywords: ['test'],
          sources: ['huggingface'],
          active: true,
        }],
        sources: {
          huggingface: { limit: 5 }
        },
      });
      expect(() => loadSearchConfig()).toThrowError("Config validation error: direction missing 'name' or 'name' is empty.");
    });

    it('should throw an error if a direction is missing "keywords"', () => {
      setMockConfig({
        directions: [{
          name: 'Test Direction',
          description: 'A test direction.',
          sources: ['huggingface'],
          active: true,
        }],
        sources: {
          huggingface: { limit: 5 }
        },
      });
      expect(() => loadSearchConfig()).toThrowError("Config validation error: direction 'Test Direction' missing 'keywords' or 'keywords' is empty.");
    });

    it('should throw an error if a direction has empty "keywords"', () => {
      setMockConfig({
        directions: [{
          name: 'Test Direction',
          description: 'A test direction.',
          keywords: [],
          sources: ['huggingface'],
          active: true,
        }],
        sources: {
          huggingface: { limit: 5 }
        },
      });
      expect(() => loadSearchConfig()).toThrowError("Config validation error: direction 'Test Direction' missing 'keywords' or 'keywords' is empty.");
    });


    it('should throw an error if a direction is missing "sources"', () => {
      setMockConfig({
        directions: [{
          name: 'Test Direction',
          description: 'A test direction.',
          keywords: ['test'],
          active: true,
        }],
        sources: {
          huggingface: { limit: 5 }
        },
      });
      expect(() => loadSearchConfig()).toThrowError("Config validation error: direction 'Test Direction' missing 'sources' or 'sources' is empty.");
    });

    it('should throw an error if a direction has empty "sources"', () => {
      setMockConfig({
        directions: [{
          name: 'Test Direction',
          description: 'A test direction.',
          keywords: ['test'],
          sources: [],
          active: true,
        }],
        sources: {
          huggingface: { limit: 5 }
        },
      });
      expect(() => loadSearchConfig()).toThrowError("Config validation error: direction 'Test Direction' missing 'sources' or 'sources' is empty.");
    });

    it('should throw an error if a direction is missing "active"', () => {
      setMockConfig({
        directions: [{
          name: 'Test Direction',
          description: 'A test direction.',
          keywords: ['test'],
          sources: ['huggingface'],
        }],
        sources: {
          huggingface: { limit: 5 }
        },
      });
      expect(() => loadSearchConfig()).toThrowError("Config validation error: direction 'Test Direction' missing 'active' or 'active' is not a boolean.");
    });

    it('should throw an error if a direction has invalid "active" type', () => {
      setMockConfig({
        directions: [{
          name: 'Test Direction',
          description: 'A test direction.',
          keywords: ['test'],
          sources: ['huggingface'],
          active: 'true' as any, // intentional wrong type
        }],
        sources: {
          huggingface: { limit: 5 }
        },
      });
      expect(() => loadSearchConfig()).toThrowError("Config validation error: direction 'Test Direction' missing 'active' or 'active' is not a boolean.");
    });

    it('should throw an error if a direction references an unknown source', () => {
      setMockConfig({
        directions: [{
          name: 'Test Direction',
          description: 'A test direction.',
          keywords: ['test'],
          sources: ['unknownSource'],
          active: true,
        }],
        sources: {
          huggingface: { limit: 5 }
        },
      });
      expect(() => loadSearchConfig()).toThrowError("Config validation error: direction 'Test Direction' references unknown source 'unknownSource'.");
    });
  });

  describe('getActiveDirections', () => {
    it('should return only active directions', () => {
      setMockConfig({
        directions: [
          {
            name: 'Active Direction 1',
            description: '...',
            keywords: ['k1'],
            sources: ['s1'],
            active: true,
          },
          {
            name: 'Inactive Direction',
            description: '...',
            keywords: ['k2'],
            sources: ['s1'],
            active: false,
          },
          {
            name: 'Active Direction 3',
            description: '...',
            keywords: ['k3'],
            sources: ['s2'],
            active: true,
          },
        ],
        sources: {
          s1: {},
          s2: {},
        },
      });
      loadSearchConfig(); // Load the config into cache

      const activeDirections = getActiveDirections();
      expect(activeDirections.map((d: SearchDirection) => d.name)).toEqual(['Active Direction 1', 'Active Direction 3']);
    });

    it('should return an empty array if no directions are active', () => {
      setMockConfig({
        directions: [{
          name: 'Inactive Direction',
          description: '...',
          keywords: ['k1'],
          sources: ['s1'],
          active: false,
        }],
        sources: {
          s1: {}
        },
      });
      loadSearchConfig(); // Load the config into cache

      const activeDirections = getActiveDirections();
      expect(activeDirections).toEqual([]);
    });
  });

  describe('getQueriesForSource', () => {
    beforeEach(() => {
      // Setup a valid config for these tests
      setMockConfig({
        directions: [{
          name: 'Dir 1',
          description: '...',
          keywords: ['kw1', 'kw2'],
          sources: ['sourceA', 'sourceB'],
          active: true,
        }, {
          name: 'Dir 2',
          description: '...',
          keywords: ['kw2', 'kw3'],
          sources: ['sourceA'],
          active: true,
        }, {
          name: 'Dir 3 (inactive)',
          description: '...',
          keywords: ['kw4'],
          sources: ['sourceA'],
          active: false,
        }, {
          name: 'Dir 4 (other source)',
          description: '...',
          keywords: ['kw5'],
          sources: ['sourceC'],
          active: true,
        }],
        sources: {
          sourceA: {},
          sourceB: {},
          sourceC: {}
        },
      });
      loadSearchConfig(); // Load the config into cache
    });

    it('should aggregate keywords from active directions for a given source', () => {
      const queries = getQueriesForSource('sourceA');
      expect(queries).toEqual(['kw1', 'kw2', 'kw3']); // kw2 should be unique
    });

    it('should return an empty array if the source has no active directions', () => {
      // Clear the cache first, then set a new config that has sourceB but not sourceA
      clearConfigCache();
      setMockConfig({
        directions: [{
          name: 'Dir 1',
          description: '...',
          keywords: ['kw1'],
          sources: ['sourceB'],
          active: true,
        }],
        sources: {
          sourceA: {},
          sourceB: {}
        },
      });
      reloadConfig(); // Clear cache and load new config

      const queries = getQueriesForSource('sourceA');
      expect(queries).toEqual([]);
    });

    it('should return unique keywords', () => {
      // Clear the cache first, then set a new config with different keywords
      clearConfigCache();
      setMockConfig({
        directions: [{
          name: 'Dir 1',
          description: '...',
          keywords: ['common', 'unique1'],
          sources: ['sourceA'],
          active: true,
        }, {
          name: 'Dir 2',
          description: '...',
          keywords: ['common', 'unique2'],
          sources: ['sourceA'],
          active: true,
        }],
        sources: {
          sourceA: {}
        },
      });
      reloadConfig(); // Clear cache and load new config

      const queries = getQueriesForSource('sourceA');
      expect(queries).toEqual(['common', 'unique1', 'unique2']);
    });
  });

  describe('getSourceConfig', () => {
    const fullConfig: SearchConfig = {
      directions: [{
        name: 'Dir 1',
        description: '...',
        keywords: ['kw1'],
        sources: ['huggingface', 'arxiv'],
        active: true,
      }],
      sources: {
        huggingface: {
          limit: 10
        },
        arxiv: {
          limit: 5,
          categories: ['cs.AI']
        },
      },
    };

    beforeEach(() => {
      setMockConfig(fullConfig);
      loadSearchConfig(); // Load the config into cache
    });

    it('should return the correct source-specific configuration', () => {
      const hfConfig = getSourceConfig<{ limit: number }>('huggingface');
      expect(hfConfig).toEqual({
        limit: 10
      });

      const arxivConfig = getSourceConfig<{
        limit: number;
        categories: string[]
      }>('arxiv');
      expect(arxivConfig).toEqual({
        limit: 5,
        categories: ['cs.AI']
      });
    });

    it('should throw an error if the source config is not found', () => {
      // The beforeEach already loaded a config, so we need to ensure this specific test clears
      // it or sets up its own mock specifically for an error scenario.
      // For this test, we expect the config *not* to contain 'nonExistentSource',
      // so the loaded 'fullConfig' is actually fine.
      expect(() => getSourceConfig('nonExistentSource')).toThrowError("Source config for 'nonExistentSource' not found.");
    });
  });

  describe('reloadConfig', () => {
    it('should clear the cache and reload the config', () => {
      const initialConfig: SearchConfig = {
        directions: [{
          name: 'Initial',
          description: '...',
          keywords: ['initial'],
          sources: ['s1'],
          active: true,
        }],
        sources: {
          s1: {}
        },
      };
      setMockConfig(initialConfig);
      loadSearchConfig(); // Load initial config

      const newConfig: SearchConfig = {
        directions: [{
          name: 'Reloaded',
          description: '...',
          keywords: ['reloaded'],
          sources: ['s2'],
          active: true,
        }],
        sources: {
          s2: {}
        },
      };
      mockFs.readFileSync.mockReturnValueOnce(JSON.stringify(newConfig)); // Set new content for next read

      const reloaded = reloadConfig();
      expect(reloaded).toEqual(newConfig);
      expect(mockFs.readFileSync).toHaveBeenCalledTimes(2); // Called for initial load and reload
    });
  });
});
