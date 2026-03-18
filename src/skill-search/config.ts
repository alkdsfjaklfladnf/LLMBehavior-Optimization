import path from "path";

export const SKILL_KB_PATH = path.join(
  process.cwd(),
  "data",
  "skill-search",
  "skills-kb.json"
);

export const MAX_SKILL_ITEMS = 5000;

export const EVAL_BATCH_SIZE = 20;
export const SECURITY_BATCH_SIZE = 20;
export const REBUILD_BATCH_SIZE = 10;

export const SOURCES = {
  AWESOME_LIST_REPO: "VoltAgent/awesome-openclaw-skills",
  AWESOME_LIST_BRANCH: "main",
  HERMES_REPO: "NousResearch/hermes-agent",
  HERMES_BRANCH: "main",
  HERMES_SKILLS_PATH: "skills",
  GITHUB_RAW_BASE: "https://raw.githubusercontent.com",
  GITHUB_API_BASE: "https://api.github.com",
} as const;
