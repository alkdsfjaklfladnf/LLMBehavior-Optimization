export interface SkillEntry {
  id: string;                    // source_skillname (e.g. "awesome_commit-helper")
  source: "clawhub" | "hermes" | "awesome";
  name: string;
  description: string;           // original description from source
  semanticSummary: string;       // LLM-generated capability summary (empty string until scanned)
  capabilities: string[];        // extracted capability tags (empty array until scanned)
  category: string;
  url: string;                   // source URL
  securityFlags: string[];       // potential risks noted (empty array until scanned)
  swhRelevance: number;          // 0-100 relevance to SWH stack (0 until scanned)
  fetchedAt: string;             // ISO timestamp
  scannedAt: string;             // ISO timestamp (empty string until scanned)
}

export interface SkillKnowledgeBase {
  lastUpdated: string;
  items: SkillEntry[];
}

export interface SkillReport {
  generatedAt: string;
  totalItemsInKb: number;
  newItemsThisRun: number;
  bySource: Record<SkillEntry["source"], number>;
  byCategory: Record<string, number>;
  topRelevant: SkillEntry[];     // top 10 by swhRelevance
}
