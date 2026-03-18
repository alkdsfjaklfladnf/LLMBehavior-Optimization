import { EvaluationScore, SkillEntry } from "./types";
import { SOURCES } from "./config";

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const EVALUATOR_MODEL = "mistralai/mistral-small";

// Files to attempt fetching from a skill's GitHub repo (in priority order)
const GITHUB_SOURCE_FILES = [
  "README.md",
  "SKILL.md",
  "index.ts",
  "src/index.ts",
  "main.py",
  "index.js",
];

const MAX_SOURCE_CHARS = 6000;

const EVALUATOR_SYSTEM_PROMPT =
  "You are a senior software engineer evaluating AI agent skills for adoption at a TypeScript AI agent pipeline company.";

const EVALUATOR_USER_PROMPT = `Evaluate this AI agent skill based on its source code and metadata. Return ONLY a JSON object with these exact fields:
- codeQuality (integer 1-10): Is the code well-structured, typed, and tested?
- documentationQuality (integer 1-10): Is usage clear and are examples provided?
- maintenanceStatus (string): "active", "stale", or "abandoned"
- practicalUsability (integer 1-10): Can this be deployed as-is with minimal effort?
- swhValuePotential (integer 1-10): How useful for a TypeScript AI agent pipeline company?
- evaluationVerdict (string): "adopt", "evaluate_further", or "skip"
- evaluationReason (string): One sentence justification for the verdict.

Skill name: {name}
Description: {description}
Source URL: {url}
Source code (may be truncated):
{sourceCode}`;

interface OpenRouterResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
}

interface RawEvalResult {
  codeQuality?: unknown;
  documentationQuality?: unknown;
  maintenanceStatus?: unknown;
  practicalUsability?: unknown;
  swhValuePotential?: unknown;
  evaluationVerdict?: unknown;
  evaluationReason?: unknown;
}

function parseGitHubRepoUrl(url: string): { owner: string; repo: string } | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "github.com") return null;
    const parts = parsed.pathname.replace(/^\//, "").split("/");
    if (parts.length < 2 || !parts[0] || !parts[1]) return null;
    return { owner: parts[0], repo: parts[1].replace(/\.git$/, "") };
  } catch {
    return null;
  }
}

/**
 * Fetches available source files from a skill's GitHub repository.
 * Returns concatenated content (up to MAX_SOURCE_CHARS).
 * Returns empty string for non-GitHub URLs or on fetch failure.
 */
export async function fetchSkillSourceCode(
  url: string,
  opts?: { githubToken?: string }
): Promise<string> {
  const github = parseGitHubRepoUrl(url);
  if (!github) return "";

  const token = opts?.githubToken ?? process.env.GITHUB_TOKEN;
  const headers: Record<string, string> = token
    ? { Authorization: `token ${token}` }
    : {};

  const { owner, repo } = github;
  const chunks: string[] = [];

  for (const file of GITHUB_SOURCE_FILES) {
    const rawUrl = `${SOURCES.GITHUB_RAW_BASE}/${owner}/${repo}/main/${file}`;
    try {
      const res = await fetch(rawUrl, { headers });
      if (res.ok) {
        const text = await res.text();
        chunks.push(`=== ${file} ===\n${text}`);
        if (chunks.join("\n\n").length >= MAX_SOURCE_CHARS) break;
      }
    } catch {
      // Skip files that fail to fetch
    }
  }

  return chunks.join("\n\n").slice(0, MAX_SOURCE_CHARS);
}

function clampScore(val: unknown): number {
  if (typeof val !== "number" || isNaN(val)) return 5;
  return Math.min(10, Math.max(1, Math.round(val)));
}

function parseMaintenanceStatus(val: unknown): "active" | "stale" | "abandoned" {
  if (val === "active" || val === "stale" || val === "abandoned") return val;
  return "stale";
}

function parseVerdict(val: unknown): "adopt" | "evaluate_further" | "skip" {
  if (val === "adopt" || val === "evaluate_further" || val === "skip") return val;
  return "skip";
}

async function callOpenRouterEvaluator(
  entry: SkillEntry,
  sourceCode: string,
  apiKey: string
): Promise<{ score: EvaluationScore; verdict: "adopt" | "evaluate_further" | "skip"; reason: string }> {
  const userMessage = EVALUATOR_USER_PROMPT
    .replace("{name}", entry.name)
    .replace("{description}", entry.description)
    .replace("{url}", entry.url)
    .replace("{sourceCode}", sourceCode || "(no source code available)");

  const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://swhoraclix.com",
      "X-Title": "SW Horaclix Skill Evaluator",
    },
    body: JSON.stringify({
      model: EVALUATOR_MODEL,
      max_tokens: 512,
      messages: [
        { role: "system", content: EVALUATOR_SYSTEM_PROMPT },
        { role: "user", content: userMessage },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenRouter API error: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as OpenRouterResponse;

  if (data.error) {
    throw new Error(`OpenRouter error: ${data.error.message}`);
  }

  const text = data.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error("Empty response from OpenRouter");
  }

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("No JSON found in evaluator response");
  }

  const parsed = JSON.parse(jsonMatch[0]) as RawEvalResult;

  return {
    score: {
      codeQuality: clampScore(parsed.codeQuality),
      documentationQuality: clampScore(parsed.documentationQuality),
      maintenanceStatus: parseMaintenanceStatus(parsed.maintenanceStatus),
      practicalUsability: clampScore(parsed.practicalUsability),
      swhValuePotential: clampScore(parsed.swhValuePotential),
    },
    verdict: parseVerdict(parsed.evaluationVerdict),
    reason: typeof parsed.evaluationReason === "string" ? parsed.evaluationReason : "",
  };
}

function makeFallbackResult(): { score: EvaluationScore; verdict: "adopt" | "evaluate_further" | "skip"; reason: string } {
  return {
    score: {
      codeQuality: 5,
      documentationQuality: 5,
      maintenanceStatus: "stale",
      practicalUsability: 5,
      swhValuePotential: 5,
    },
    verdict: "skip",
    reason: "Evaluation unavailable",
  };
}

/**
 * Fetches source code for a SkillEntry and evaluates it via OpenRouter.
 * Fills evaluatedAt, evaluationScore, evaluationVerdict, evaluationReason.
 * Returns updated SkillEntry. On any error, returns graceful fallback (no throw).
 */
export async function evaluateSkillEntry(
  entry: SkillEntry,
  opts?: { apiKey?: string; githubToken?: string }
): Promise<SkillEntry> {
  const apiKey = opts?.apiKey ?? process.env.OPENROUTER_API_KEY ?? "";

  if (!apiKey) {
    console.warn(`[evaluator] OPENROUTER_API_KEY not set — skipping evaluation for ${entry.name}`);
    const fallback = makeFallbackResult();
    return {
      ...entry,
      evaluatedAt: new Date().toISOString(),
      evaluationScore: fallback.score,
      evaluationVerdict: fallback.verdict,
      evaluationReason: "No API key configured",
    };
  }

  try {
    const sourceCode = await fetchSkillSourceCode(entry.url, { githubToken: opts?.githubToken });
    const result = await callOpenRouterEvaluator(entry, sourceCode, apiKey);
    return {
      ...entry,
      evaluatedAt: new Date().toISOString(),
      evaluationScore: result.score,
      evaluationVerdict: result.verdict,
      evaluationReason: result.reason,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[evaluator] Failed to evaluate ${entry.name}: ${msg} — using fallback`);
    const fallback = makeFallbackResult();
    return {
      ...entry,
      evaluatedAt: new Date().toISOString(),
      evaluationScore: fallback.score,
      evaluationVerdict: fallback.verdict,
      evaluationReason: "Evaluation failed",
    };
  }
}

/**
 * Evaluates a batch of SkillEntry items that have not been evaluated yet (evaluatedAt absent).
 * Processes up to batchSize items per call (default 20).
 * Returns all entries (evaluated + previously evaluated).
 */
export async function evaluateBatch(
  entries: SkillEntry[],
  opts?: { batchSize?: number; apiKey?: string; githubToken?: string }
): Promise<SkillEntry[]> {
  const batchSize = opts?.batchSize ?? 20;
  const unevaluated = entries.filter((e) => !e.evaluatedAt);
  const alreadyEvaluated = entries.filter((e) => !!e.evaluatedAt);

  const toEvaluate = unevaluated.slice(0, batchSize);
  const remaining = unevaluated.slice(batchSize);

  const evaluated: SkillEntry[] = [];
  for (const entry of toEvaluate) {
    const result = await evaluateSkillEntry(entry, { apiKey: opts?.apiKey, githubToken: opts?.githubToken });
    evaluated.push(result);
  }

  // remaining unevaluated items are returned as-is (will be picked up on next batch run)
  return [...alreadyEvaluated, ...evaluated, ...remaining];
}
