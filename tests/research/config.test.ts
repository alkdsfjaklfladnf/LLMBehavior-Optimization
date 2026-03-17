// tests/research/config.test.ts

import * as path from 'path';

// Mock fs *before* anything tries to import it (e.g., config.ts)
// This must be at the very top of the file, before any imports that might use 'fs'
jest.mock('fs', () => ({
  readFileSync: jest.fn(),
}));

const mockFs = require('fs') as jest.Mocked<typeof import('fs')>;

// Import types for use in tests
import type { SearchConfig, SearchDirection } from '../../src/research/config';


describe('Config Loader', () => {
  // Import dynamically inside each test to ensure fresh module state
  const getConfigModule = () => require('../../src/research/config') as typeof import('../../src/research/config');
  
  const CONFIG_FILE_PATH = path.join(process.cwd(), 'data', 'research', 'search-config.json');

  beforeEach(() => {
    jest.clearAllMocks();
    require('../../src/research/config').clearConfigCache();
    mockFs.readFileSync.mockReset();
  });

  // Helper to set mock config content
  const setMockConfig = (content: any) => {
    mockFs.readFileSync.mockReturnValue(JSON.stringify(content));
  };


  describe('loadSearchConfig', () => {
    it('should load a valid config successfully', () => {
      const { loadSearchConfig } = getConfigModule();
      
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
      const { loadSearchConfig } = getConfigModule();
      
      mockFs.readFileSync.mockImplementation(() => {
        const error: any = new Error('File not found');
        error.code = 'ENOENT';
        throw error;
      });
      expect(() => loadSearchConfig()).toThrowError(`Config validation error: config file not found at ${CONFIG_FILE_PATH}`);
    });

    it('should throw an error if config file has invalid JSON', () => {
      const { loadSearchConfig } = getConfigModule();
      
      mockFs.readFileSync.mockReturnValue('invalid json');
      expect(() => loadSearchConfig()).toThrowError('Config validation error: invalid JSON in config file');
    });

    it('should throw an error if "directions" is missing', () => {
      const { loadSearchConfig } = getConfigModule();
      
      setMockConfig({
        sources: {
          huggingface: { limit: 5 }
        }
      });
      expect(() => loadSearchConfig()).toThrowError("Config validation error: 'directions' must be a non-empty array.");
    });

    it('should throw an error if "directions" is an empty array', () => {
      const { loadSearchConfig } = getConfigModule();
      
      setMockConfig({
        directions: [],
        sources: {
          huggingface: { limit: 5 }
        }
      });
      expect(() => loadSearchConfig()).toThrowError("Config validation error: 'directions' array cannot be empty.");
    });

    it('should throw an error if a direction is missing "name"', () => {
      const { loadSearchConfig } = getConfigModule();
      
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
      const { loadSearchConfig } = getConfigModule();
      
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
      const { loadSearchConfig } = getConfigModule();
      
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
      const { loadSearchConfig } = getConfigModule();
      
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
      const { loadSearchConfig } = getConfigModule();
      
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
      const { loadSearchConfig } = getConfigModule();
      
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

    it('should throw an error if "active" is not a boolean', () => {
      const { loadSearchConfig } = getConfigModule();
      
      setMockConfig({
        directions: [{
          name: 'Test Direction',
          description: 'A test direction.',
          keywords: ['test'],
          sources: ['huggingface'],
          active: 'true', // string instead of boolean
        }],
        sources: {
          huggingface: { limit: 5 }
        },
      });
      expect(() => loadSearchConfig()).toThrowError("Config validation error: direction 'Test Direction' missing 'active' or 'active' is not a boolean.");
    });

    it('should throw an error if a direction references an unknown source', () => {
      const { loadSearchConfig } = getConfigModule();
      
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

  describe('Caching', () => {
    it('should cache the config after first load', () => {
      const { loadSearchConfig } = getConfigModule();
      
      const validConfig: SearchConfig = {
        directions: [{
          name: 'Test Direction',
          description: 'A test direction.',
          keywords: ['test'],
          sources: ['huggingface'],
          active: true,
        }],
        sources: {
          huggingface: { limit: 5 }
        },
      };
      setMockConfig(validConfig);
      loadSearchConfig(); // First call
      loadSearchConfig(); // Second call (uses cache)

      expect(mockFs.readFileSync).toHaveBeenCalledTimes(1); // Should only read once
    });
  });

  describe('getActiveDirections', () => {
    beforeEach(() => {
      const { loadSearchConfig, clearConfigCache } = getConfigModule();
      clearConfigCache();
      
      // Setup a valid config for these tests
      setMockConfig({
        directions: [{
          name: 'Active Direction 1',
          description: '...',
          keywords: ['k1'],
          sources: ['s1'],
          active: true,
        }, {
          name: 'Inactive Direction 2',
          description: '...',
          keywords: ['k2'],
          sources: ['s2'],
          active: false,
        }, {
          name: 'Active Direction 3',
          description: '...',
          keywords: ['k3'],
          sources: ['s3'],
          active: true,
        }],
        sources: {
          s1: {},
          s2: {},
          s3: {}
        },
      });
      loadSearchConfig(); // Load the config into cache
    });
    
    it('should return only active directions', () => {
      const { getActiveDirections } = getConfigModule();
      
      const activeDirections = getActiveDirections();
      expect(activeDirections.length).toBe(2);
      expect(activeDirections.map((d: SearchDirection) => d.name)).toEqual(['Active Direction 1', 'Active Direction 3']);
    });

    it('should return an empty array if no directions are active', () => {
      const { getActiveDirections, loadSearchConfig, clearConfigCache } = getConfigModule();
      clearConfigCache();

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
      const { loadSearchConfig, clearConfigCache } = getConfigModule();
      clearConfigCache();
      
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
      const { getQueriesForSource } = getConfigModule();
      
      const queries = getQueriesForSource('sourceA');
      expect(queries).toEqual(['kw1', 'kw2', 'kw3']); // kw2 should be unique
    });

    it('should return an empty array if the source has no active directions', () => {
      const { getQueriesForSource, loadSearchConfig, clearConfigCache } = getConfigModule();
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
      loadSearchConfig(); // Load the config into cache

      const queries = getQueriesForSource('sourceA');
      expect(queries).toEqual([]);
    });

    it('should return unique keywords', () => {
      const { getQueriesForSource, loadSearchConfig, clearConfigCache } = getConfigModule();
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
      loadSearchConfig(); // Load the config into cache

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
      const { loadSearchConfig, clearConfigCache } = getConfigModule();
      clearConfigCache();
      
      setMockConfig(fullConfig);
      loadSearchConfig(); // Load the config into cache
    });

    it('should return the correct source-specific configuration', () => {
      const { getSourceConfig } = getConfigModule();
      
      const hfConfig = getSourceConfig('huggingface') as { limit: number };
      expect(hfConfig).toEqual({
        limit: 10
      });

      const arxivConfig = getSourceConfig('arxiv') as { limit: number; categories: string[] };
      expect(arxivConfig).toEqual({
        limit: 5,
        categories: ['cs.AI']
      });
    });

    it('should throw an error if the source config is not found', () => {
      const { getSourceConfig } = getConfigModule();
      
      expect(() => getSourceConfig('nonExistentSource')).toThrowError("Source config for 'nonExistentSource' not found.");
    });
  });

  describe('reloadConfig', () => {
    it('should clear the cache and reload the config', () => {
      const { loadSearchConfig, reloadConfig } = getConfigModule();
      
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
