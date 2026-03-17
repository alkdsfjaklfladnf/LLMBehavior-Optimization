import { Category } from "./types";

interface CategoryRule {
  category: Category;
  keywords: string[];
}

const RULES: CategoryRule[] = [
  {
    category: "regulatory_change",
    keywords: [
      "regulation",
      "policy",
      "law",
      "ban",
      "eu ai act",
      "compliance",
      "safety board",
      "executive order",
      "legislation",
      "nist",
      "governance",
    ],
  },
  {
    category: "industry_move",
    keywords: [
      "acqui",
      "acquires",
      "acquisition",
      "funding",
      "raises",
      "valuation",
      "partnership",
      "launches",
      "announces",
      "series",
      "investment",
      "hiring",
      "layoff",
      "spin-off",
    ],
  },
  {
    category: "skill_tool",
    keywords: [
      "tool",
      "function calling",
      "api integration",
      "external tool",
      "agent tool",
    ],
  },
  {
    category: "prompt_technique",
    keywords: [
      "prompt engineering",
      "chain of thought",
      "cot",
      "few-shot",
      "zero-shot",
      "rag",
      "retrieval augmented generation",
      "prompt optimization",
    ],
  },
  {
    category: "workflow_automation",
    keywords: [
      "workflow",
      "automation",
      "pipeline",
      "orchestrat",
      "n8n",
      "zapier",
      "make.com",
      "api chain",
      "scheduled",
    ],
  },
  {
    category: "cost_optimization",
    keywords: [
      "cost",
      "pricing",
      "token usage",
      "cheap",
      "budget",
      "cache",
      "batch",
    ],
  },
  {
    category: "competitive_intel",
    keywords: [
      "competitor",
      "market",
      "comparison",
      "versus",
      "vs ",
      "alternative to",
      "better than",
    ],
  },
  {
    category: "monetization_opportunity",
    keywords: [
      "monetiz",
      "revenue",
      "saas",
      "pricing model",
      "subscription",
      "marketplace",
      "acquisition",
      "startup",
    ],
  },
  {
    category: "tool_release",
    keywords: [
      "library",
      "framework",
      "sdk",
      "toolkit",
      "platform",
      "infrastructure",
      "pipeline",
      "agent framework",
      "open source",
      "release",
      "v1.0",
      "v2.0",
      "langchain",
      "llamaindex",
      "autogen",
      "crewai",
      "dspy",
    ],
  },
  {
    category: "training_technique",
    keywords: [
      "rlhf",
      "reinforcement learning from human feedback",
      "dpo",
      "direct preference optimization",
      "fine-tuning",
      "lora",
      "qlora",
      "adapter",
      "peft",
      "instruction tuning",
      "pretraining",
      "distillation",
      "pruning",
      "quantization",
      "scaling law",
      "training technique",
      "curriculum",
      "reward model",
    ],
  },
  {
    category: "new_model",
    keywords: [
      "model",
      "llm",
      "large language model",
      "transformer",
      "weights",
      "checkpoint",
      "parameter",
      "benchmark",
      "state-of-the-art",
      "sota",
      "gpt",
      "claude",
      "gemini",
      "llama",
      "mistral",
      "diffusion",
      "multimodal",
      "vision-language",
      "text-to-image",
      "speech",
    ],
  },
];

/** Keyword-based categorizer. Returns the first matching category or 'other'. */
export function categorize(title: string, summary: string): Category {
  const text = `${title} ${summary}`.toLowerCase();
  for (const rule of RULES) {
    if (rule.keywords.some((kw) => text.includes(kw))) {
      return rule.category;
    }
  }
  return "other";
}

/** Scores relevance of an item based on keywords. */
export function scoreRelevance(title: string, summary: string): number {
  const text = `${title} ${summary}`.toLowerCase();
  let score = 0;

  const highWeightKeywords = [
    "paperclip",
    "openclaw",
    "multi-agent",
    "agent orchestration",
    "claude code",
  ];
  const mediumWeightKeywords = [
    "gemini",
    "codex",
    "prompt engineering",
    "automation",
    "coding agent",
  ];
  const lowWeightKeywords = ["llm", "ai tool", "api", "workflow", "open source"];

  for (const keyword of highWeightKeywords) {
    const regex = new RegExp(`\\b${keyword}\\b`, "i"); // "i" for case-insensitive
    if (regex.test(text)) {
      score += 15;
    }
  }

  for (const keyword of mediumWeightKeywords) {
    const regex = new RegExp(`\\b${keyword}\\b`, "i");
    if (regex.test(text)) {
      score += 10;
    }
  }

  for (const keyword of lowWeightKeywords) {
    const regex = new RegExp(`\\b${keyword}\\b`, "i");
    if (regex.test(text)) {
      score += 5;
    }
  }

  return Math.min(score, 100);
}

/**
 * Extract up to 5 relevant tags from text.
 * Tags are meaningful noun phrases found in the title.
 */
export function extractTags(title: string): string[] {
  const tagPatterns = [
    /\b(llm|gpt|bert|transformer|diffusion|rlhf|lora|qlora|dpo|peft|vit|llama|mistral|gemini|claude|grok|phi|qwen|deepseek)\b/gi,
    /\b(fine.?tun(?:ing|ed)|pre.?train(?:ing|ed)|instruction.?tun(?:ing|ed))\b/gi,
    /\b(multimodal|vision.language|text.to.image|code.generation|reasoning|alignment)\b/gi,
    /\b(open.source|benchmark|evaluation|efficiency|safety|interpretability)\b/gi,
  ];
  const found = new Set<string>();
  for (const re of tagPatterns) {
    const matches = title.match(re);
    if (matches) matches.forEach((m) => found.add(m.toLowerCase()));
    if (found.size >= 5) break;
  }
  return [...found].slice(0, 5);
}

/** Returns true if this item is relevant to agent/tooling operations. */
export function flagForOps(title: string, summary: string): boolean {
  const text = `${title} ${summary}`.toLowerCase();
  const opsKeywords = [
    "agent",
    "coding agent",
    "code generation",
    "multi-agent",
    "tool use",
    "function calling",
    "agentic",
    "autonomous",
    "code completion",
    "devops",
    "software engineer",
    "paperclip",
    "orchestrat",
    "workflow automation",
    "llm-based",
    "llm agent",
    "context window",
    "long context",
  ];
  const keywordFlag = opsKeywords.some((kw) => text.includes(kw));

  // Additionally flag if relevance score is high
  const score = scoreRelevance(title, summary);
  const scoreFlag = score >= 80;

  return keywordFlag || scoreFlag;
}
