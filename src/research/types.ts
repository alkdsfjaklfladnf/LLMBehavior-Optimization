export type Category =
  | "new_model"
  | "training_technique"
  | "tool_release"
  | "industry_move"
  | "regulatory_change"
  | "other"
  | "skill_tool"
  | "prompt_technique"
  | "workflow_automation"
  | "cost_optimization"
  | "competitive_intel"
  | "monetization_opportunity";

export const ALL_CATEGORIES: Category[] = [
  "new_model",
  "training_technique",
  "tool_release",
  "industry_move",
  "regulatory_change",
  "other",
  "skill_tool",
  "prompt_technique",
  "workflow_automation",
  "cost_optimization",
  "competitive_intel",
  "monetization_opportunity",
];

export interface ResearchItem {
  id: string;
  source:
    | "huggingface_papers"
    | "arxiv"
    | "twitter"
    | "twitter_profiles"
    | "websearch"
    | "youtube"
    | "hackernews"
    | "reddit";
  title: string;
  summary: string;
  url: string;
  authors: string[];
  publishedAt: string;
  category: Category;
  tags: string[];
  /** True if this item is relevant to improving our agent/tooling operations. */
  flaggedForOps: boolean;
  relevanceScore: number; // 0-100, scored by SWH stack proximity
  deepAnalysis?: DeepAnalysis;
  fetchedAt: string;
}

export interface DeepAnalysis {
  digest: string;           // High-level digest paragraph
  technicalBreakdown: string; // What it does, how it works
  workflowIntegration: string; // How it fits SWH stack
  nativeImprovement: string;   // Can we make it better?
  competitiveAnalysis: string; // Can we beat it / monetize?
  conviction: number;          // 0-100, only 90+ passes to Board
}

export interface KnowledgeBase {
  lastUpdated: string;
  items: ResearchItem[];
}

export interface ResearchReport {
  generatedAt: string;
  totalItemsInKb: number;
  newItemsThisRun: number;
  byCategory: Record<Category, number>;
  bySource: Record<ResearchItem['source'], number>;
  flaggedForOps: ResearchItem[];
  topItems: ResearchItem[];
  highConvictionItems: ResearchItem[]; // Items that passed 90+ conviction deep analysis
  analyzedCount: number;               // How many items went through Tier 2 deep analysis
  rejectedCount: number;               // How many Tier 2 items were rejected (conviction < 90)
}
