export interface SkillMetadata {
  name: string;
  trigger: string;
  created: string;  // ISO date string
  lastUsed: string; // ISO date string
  usageCount: number;
}
