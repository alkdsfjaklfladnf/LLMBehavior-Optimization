export interface EvaluationScore {
  codeQuality: number;           // 1-10
  documentationQuality: number;  // 1-10
  maintenanceStatus: "active" | "stale" | "abandoned";
  practicalUsability: number;    // 1-10
  swhValuePotential: number;     // 1-10
}

export interface StaticAnalysisFlag {
  pattern: string;
  severity: "low" | "medium" | "high" | "critical";
  location: string;
  description: string;
}

export interface SecurityScore {
  malwareScore: number;          // 0-100
  promptInjectionRisk: number;   // 0-100
  dataExfiltrationRisk: number;  // 0-100
}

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
  // Phase 2 evaluation fields (optional — absent until evaluated)
  evaluatedAt?: string;
  evaluationScore?: EvaluationScore;
  evaluationVerdict?: "adopt" | "evaluate_further" | "skip";
  evaluationReason?: string;
  // Phase 2 rebuild fields (optional — absent until rebuilt)
  rebuiltAt?: string;            // ISO timestamp when skill was rebuilt
  rebuildPath?: string;          // path to rebuilt skill directory (data/skill-search/rebuilt/{skill-id}/)
  // Phase 2 security fields (optional — absent until security-scanned)
  securityScannedAt?: string;
  securityVerdict?: "safe" | "suspicious" | "malicious" | "needs_rebuild";
  securityScore?: SecurityScore;
  staticAnalysisFlags?: StaticAnalysisFlag[];
}

export interface SkillKnowledgeBase {
  lastUpdated: string;
  items: SkillEntry[];
}

export interface EvaluationStats {
  byVerdict: Record<"adopt" | "evaluate_further" | "skip", number>;
  avgScores: {
    codeQuality: number;
    documentationQuality: number;
    practicalUsability: number;
    swhValuePotential: number;
  };
}

export interface SecurityStats {
  byVerdict: Record<"safe" | "suspicious" | "malicious" | "needs_rebuild", number>;
  topFlaggedPatterns: Array<{ pattern: string; count: number }>;
}

export interface RebuildStats {
  rebuiltCount: number;
  rebuildPaths: string[];
}

export interface SkillReport {
  generatedAt: string;
  totalItemsInKb: number;
  newItemsThisRun: number;
  bySource: Record<SkillEntry["source"], number>;
  byCategory: Record<string, number>;
  topRelevant: SkillEntry[];     // top 10 by swhRelevance
  evaluationStats?: EvaluationStats;
  securityStats?: SecurityStats;
  rebuildStats?: RebuildStats;
}
