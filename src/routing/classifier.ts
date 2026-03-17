import { TaskType } from "./types";

// More specific types must come before generic ones (e.g. "build system" before "build")
const KEYWORD_MAP: Array<{ type: TaskType; keywords: string[] }> = [
  {
    type: "infrastructure",
    keywords: ["ci", "deploy", "build system", "pipeline"],
  },
  {
    type: "decomposition",
    keywords: ["decompose", "break down", "plan", "subtask"],
  },
  {
    type: "test",
    keywords: ["test", "spec", "coverage", "jest"],
  },
  {
    type: "documentation",
    keywords: ["doc", "readme", "agents.md"],
  },
  {
    type: "review",
    keywords: ["review", "audit", "check", "verify"],
  },
  {
    type: "config",
    keywords: ["config", "setup", "update agents", "napkin"],
  },
  {
    type: "research",
    keywords: ["research", "investigate", "analyze", "explore", "scan"],
  },
  {
    type: "implementation",
    keywords: ["implement", "build", "create", "add", "wire", "integrate"],
  },
];

export function classifyTaskType(title: string, description: string): TaskType {
  const combined = `${title} ${description}`.toLowerCase();

  for (const { type, keywords } of KEYWORD_MAP) {
    for (const keyword of keywords) {
      // Use word-boundary matching to avoid partial matches (e.g. "deploy" in "deployment")
      const pattern = new RegExp(`\\b${keyword.replace(/\s+/g, "\\s+")}\\b`);
      if (pattern.test(combined)) {
        return type;
      }
    }
  }

  return "other";
}
