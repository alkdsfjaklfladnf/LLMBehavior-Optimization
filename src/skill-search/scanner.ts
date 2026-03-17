import { SkillEntry } from "./types";

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const SCANNER_MODEL = "mistralai/mistral-small";

const SCANNER_SYSTEM_PROMPT = "You are a technical analyst evaluating AI agent skills.";

const SCANNER_USER_PROMPT = `Analyze this skill and return JSON with fields: semanticSummary (1 sentence), capabilities (array of 3-5 strings like "git automation", "code review"), securityFlags (array of security concerns, empty if none), swhRelevance (0-100 integer, how relevant to a TypeScript AI agent pipeline company). Skill name: {name}. Description: {description}.`;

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

interface ScanResult {
  semanticSummary: string;
  capabilities: string[];
  securityFlags: string[];
  swhRelevance: number;
}

async function callOpenRouter(
  name: string,
  description: string,
  apiKey: string
): Promise<ScanResult> {
  const userMessage = SCANNER_USER_PROMPT
    .replace("{name}", name)
    .replace("{description}", description);

  const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://swhoraclix.com",
      "X-Title": "SW Horaclix Skill Scanner",
    },
    body: JSON.stringify({
      model: SCANNER_MODEL,
      max_tokens: 512,
      messages: [
        { role: "system", content: SCANNER_SYSTEM_PROMPT },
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

  // Extract JSON from response (handle potential markdown code blocks)
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("No JSON found in scanner response");
  }

  const parsed = JSON.parse(jsonMatch[0]) as Partial<ScanResult>;

  return {
    semanticSummary: typeof parsed.semanticSummary === "string" ? parsed.semanticSummary : "",
    capabilities: Array.isArray(parsed.capabilities) ? parsed.capabilities : [],
    securityFlags: Array.isArray(parsed.securityFlags) ? parsed.securityFlags : [],
    swhRelevance: typeof parsed.swhRelevance === "number" ? Math.round(parsed.swhRelevance) : 0,
  };
}

/**
 * Uses a free LLM (mistral-small via OpenRouter) to analyze a SkillEntry.
 * Fills: semanticSummary, capabilities, securityFlags, swhRelevance.
 * Returns updated SkillEntry. On any error, returns graceful fallback (no throw).
 */
export async function scanSkillEntry(
  entry: SkillEntry,
  opts?: { apiKey?: string }
): Promise<SkillEntry> {
  const apiKey = opts?.apiKey ?? process.env.OPENROUTER_API_KEY ?? "";

  if (!apiKey) {
    console.warn(`[scanner] OPENROUTER_API_KEY not set — skipping scan for ${entry.name}`);
    return {
      ...entry,
      semanticSummary: entry.description,
      capabilities: [],
      securityFlags: [],
      swhRelevance: 0,
      scannedAt: new Date().toISOString(),
    };
  }

  try {
    const result = await callOpenRouter(entry.name, entry.description, apiKey);
    return {
      ...entry,
      semanticSummary: result.semanticSummary,
      capabilities: result.capabilities,
      securityFlags: result.securityFlags,
      swhRelevance: result.swhRelevance,
      scannedAt: new Date().toISOString(),
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[scanner] Failed to scan ${entry.name}: ${msg} — using fallback`);
    return {
      ...entry,
      semanticSummary: entry.description,
      capabilities: [],
      securityFlags: [],
      swhRelevance: 0,
      scannedAt: new Date().toISOString(),
    };
  }
}

/**
 * Scans a batch of SkillEntry items that have not been scanned yet (scannedAt === "").
 * Processes up to batchSize items per call (default 20).
 * Returns all entries (scanned + previously scanned).
 */
export async function scanBatch(
  entries: SkillEntry[],
  opts?: { batchSize?: number; apiKey?: string }
): Promise<SkillEntry[]> {
  const batchSize = opts?.batchSize ?? 20;
  const unscanned = entries.filter((e) => e.scannedAt === "");
  const alreadyScanned = entries.filter((e) => e.scannedAt !== "");

  const toScan = unscanned.slice(0, batchSize);
  const remaining = unscanned.slice(batchSize);

  const scanned: SkillEntry[] = [];
  for (const entry of toScan) {
    const result = await scanSkillEntry(entry, { apiKey: opts?.apiKey });
    scanned.push(result);
  }

  // remaining unscanned items are returned as-is (will be picked up on next batch run)
  return [...alreadyScanned, ...scanned, ...remaining];
}
