// src/research/config.ts

import * as fs from 'fs';
import * as path from 'path';

export interface SearchDirection {
  name: string;
  description: string;
  keywords: string[];
  sources: string[];
  active: boolean;
}

export interface SourceConfig {
  reddit?: { subreddits: string[]; postsPerSub: number };
  twitter?: { engine: string; resultsPerQuery: number };
  twitter_profiles?: {
    profiles: string[];
    adapterType: 'jina' | 'socialdata';
    resultsPerProfile: number;
  };
  youtube?: { channelIds: string[]; maxAgeDays: number };
  hackernews?: { topN: number; filterByKeywords: boolean };
  websearch?: { queriesPerDirection: number; keepRate: number };
  huggingface?: { limit: number };
  arxiv?: { limit: number; categories: string[] };
  [key: string]: any; // Allow arbitrary source names for testing
}

export interface SearchConfig {
  directions: SearchDirection[];
  sources: SourceConfig;
}

let cachedConfig: SearchConfig | null = null;

const CONFIG_FILE_PATH = path.join(process.cwd(), 'data', 'research', 'search-config.json');

export function loadSearchConfig(): SearchConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  let configContent: string;
  try {
    configContent = fs.readFileSync(CONFIG_FILE_PATH, 'utf-8');
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      throw new Error(`Config validation error: config file not found at ${CONFIG_FILE_PATH}`);
    }
    throw new Error(`Failed to read config file: ${error.message}`);
  }

  let config: any;
  try {
    config = JSON.parse(configContent);
  } catch (error: any) {
    throw new Error(`Config validation error: invalid JSON in config file: ${error.message}`);
  }

  // Validate top-level structure
  if (!config.directions || !Array.isArray(config.directions)) {
    throw new Error("Config validation error: 'directions' must be a non-empty array.");
  }
  if (config.directions.length === 0) {
    throw new Error("Config validation error: 'directions' array cannot be empty.");
  }
  if (!config.sources || typeof config.sources !== 'object') {
    throw new Error("Config validation error: 'sources' must be an object.");
  }

  // Validate directions
  for (const direction of config.directions) {
    if (typeof direction.name !== 'string' || direction.name.trim() === '') {
      throw new Error(`Config validation error: direction missing 'name' or 'name' is empty.`);
    }
    if (!direction.keywords || !Array.isArray(direction.keywords) || direction.keywords.length === 0) {
      throw new Error(`Config validation error: direction '${direction.name}' missing 'keywords' or 'keywords' is empty.`);
    }
    if (!direction.sources || !Array.isArray(direction.sources) || direction.sources.length === 0) {
      throw new Error(`Config validation error: direction '${direction.name}' missing 'sources' or 'sources' is empty.`);
    }
    if (typeof direction.active !== 'boolean') {
      throw new Error(`Config validation error: direction '${direction.name}' missing 'active' or 'active' is not a boolean.`);
    }

    // Ensure all sources referenced by directions have a config entry
    for (const sourceName of direction.sources) {
      if (!(sourceName in config.sources)) {
        throw new Error(`Config validation error: direction '${direction.name}' references unknown source '${sourceName}'.`);
      }
    }
  }

  cachedConfig = config as SearchConfig;
  return cachedConfig;
}

export function getActiveDirections(): SearchDirection[] {
  if (!cachedConfig) {
    cachedConfig = loadSearchConfig();
  }
  return cachedConfig.directions.filter(direction => direction.active);
}

export function getQueriesForSource(sourceName: string): string[] {
  if (!cachedConfig) {
    cachedConfig = loadSearchConfig();
  }
  const queries: string[] = [];
  cachedConfig.directions.forEach(direction => {
    if (direction.active && direction.sources.includes(sourceName)) {
      queries.push(...direction.keywords);
    }
  });
  return Array.from(new Set(queries)); // Return unique keywords
}

export function getSourceConfig<T>(sourceName: string): T {
  if (!cachedConfig) {
    cachedConfig = loadSearchConfig();
  }
  const config = cachedConfig.sources[sourceName as keyof SourceConfig];
  if (!config) {
    throw new Error(`Source config for '${sourceName}' not found.`);
  }
  return config as T;
}

export function reloadConfig(): SearchConfig {
  cachedConfig = null;
  return loadSearchConfig();
}

export function clearConfigCache(): void {
  cachedConfig = null;
}
