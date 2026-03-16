export type Category =
  | "new_model"
  | "training_technique"
  | "tool_release"
  | "industry_move"
  | "regulatory_change"
  | "other";

export const ALL_CATEGORIES: Category[] = [
  "new_model",
  "training_technique",
  "tool_release",
  "industry_move",
  "regulatory_change",
  "other",
];

export interface ResearchItem {
  id: string;
  source: "huggingface_papers" | "arxiv";
  title: string;
  summary: string;
  url: string;
  authors: string[];
  publishedAt: string;
  category: Category;
  tags: string[];
  /** True if this item is relevant to improving our agent/tooling operations. */
  flaggedForOps: boolean;
  fetchedAt: string;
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
  flaggedForOps: ResearchItem[];
  topItems: ResearchItem[];
}
