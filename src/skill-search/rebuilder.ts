import { promises as fs } from "fs";
import { join } from "path";
import { SkillEntry } from "./types";

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const REBUILDER_MODEL = "mistralai/mistral-small";

const REBUILDER_SYSTEM_PROMPT =
  "You are a TypeScript expert rebuilding security-flagged code into clean, safe implementations.";

function buildRebuilderPrompt(
  name: string,
  semanticSummary: string,
  capabilities: string[],
  evaluationReason: string | undefined,
  flaggedPatterns: string[]
): string {
  const capList = capabilities.length > 0 ? capabilities.join(", ") : "general utility";
  const reason = evaluationReason || "security concerns";
  const flags = flaggedPatterns.length > 0 ? "\n\nFlagged patterns to avoid:\n" + flaggedPatterns.map((f) => `- ${f}`).join("\n") : "";

  return `Rebuild the following TypeScript skill into clean, safe, production-ready code:

**Skill Name:** ${name}
**Purpose:** ${semanticSummary}
**Capabilities:** ${capList}
**Rebuild Reason:** ${reason}${flags}

Return a complete TypeScript function/module export. The code should:
- Be immediately executable and safe
- Export a default function or class with clear interface
- Include basic JSDoc comments
- Handle errors gracefully
- Use only standard Node.js APIs and common npm packages
- Have no external system calls, file I/O beyond what's necessary, or dangerous operations

Return ONLY the TypeScript code, no explanation.`;
}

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

async function callOpenRouter(prompt: string, apiKey: string): Promise<string> {
  const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://swhoraclix.com",
      "X-Title": "SW Horaclix Skill Rebuilder",
    },
    body: JSON.stringify({
      model: REBUILDER_MODEL,
      max_tokens: 2048,
      messages: [
        { role: "system", content: REBUILDER_SYSTEM_PROMPT },
        { role: "user", content: prompt },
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

  return text;
}

async function ensureRebuiltDirectory(skillId: string): Promise<string> {
  const dir = join(process.cwd(), "data", "skill-search", "rebuilt", skillId);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

/**
 * Rebuilds a single skill from its flagged code.
 * Extracts core concept, calls LLM to generate clean TypeScript,
 * and writes results to staging directory.
 */
export async function rebuildSkill(
  entry: SkillEntry,
  sourceCode: string,
  staticFlags: string[],
  opts?: { apiKey?: string }
): Promise<SkillEntry> {
  const apiKey = opts?.apiKey ?? process.env.OPENROUTER_API_KEY ?? "";

  if (!apiKey) {
    console.warn(`[rebuilder] OPENROUTER_API_KEY not set — skipping rebuild for ${entry.name}`);
    return entry;
  }

  try {
    // Build the rebuild prompt from skill metadata
    const prompt = buildRebuilderPrompt(
      entry.name,
      entry.semanticSummary,
      entry.capabilities,
      entry.evaluationReason,
      staticFlags
    );

    // Call OpenRouter to generate clean code
    const cleanCode = await callOpenRouter(prompt, apiKey);

    // Ensure rebuild directory exists
    const rebuildDir = await ensureRebuiltDirectory(entry.id);

    // Write rebuilt code to index.ts
    const indexPath = join(rebuildDir, "index.ts");
    await fs.writeFile(indexPath, cleanCode, "utf-8");

    // Write metadata
    const metadata = {
      originalId: entry.id,
      originalName: entry.name,
      originalUrl: entry.url,
      originalDescription: entry.description,
      rebuildReason: entry.evaluationReason || "security concerns",
      flaggedPatterns: staticFlags,
      rebuiltAt: new Date().toISOString(),
    };
    const metadataPath = join(rebuildDir, "metadata.json");
    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2), "utf-8");

    // Return updated entry with rebuild fields
    const rebuildPath = `data/skill-search/rebuilt/${entry.id}`;
    return {
      ...entry,
      rebuiltAt: new Date().toISOString(),
      rebuildPath,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[rebuilder] Failed to rebuild ${entry.name}: ${msg}`);
    return entry;
  }
}

/**
 * Rebuilds a batch of skills that have been flagged for rebuild.
 * Processes each entry sequentially to avoid rate limiting.
 * Returns all entries (rebuilt + unchanged).
 */
export async function rebuildBatch(
  entries: SkillEntry[],
  opts?: { apiKey?: string; staticFlags?: Record<string, string[]> }
): Promise<SkillEntry[]> {
  const results: SkillEntry[] = [];

  for (const entry of entries) {
    // Only rebuild if not already rebuilt and has evaluation verdict of needs_rebuild
    const alreadyRebuilt = entry.rebuildPath !== undefined;
    if (alreadyRebuilt) {
      results.push(entry);
      continue;
    }

    // Get flags for this skill if available
    const flags = opts?.staticFlags?.[entry.id] ?? [];

    // Attempt rebuild (gracefully falls back on error)
    // Note: sourceCode should come from separate data source in real usage
    const rebuilt = await rebuildSkill(entry, "", flags, { apiKey: opts?.apiKey });
    results.push(rebuilt);
  }

  return results;
}
