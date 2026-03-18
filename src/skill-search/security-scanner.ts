import { SkillEntry, StaticAnalysisFlag, SecurityScore } from "./types";

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const SECURITY_MODEL = "mistralai/mistral-small";

const SECURITY_SYSTEM_PROMPT =
  "You are a security researcher analyzing AI agent skill code for malware, prompt injection, and data exfiltration risks.";

const SECURITY_USER_PROMPT = `Analyze this code for security threats. Return ONLY a JSON object with these exact fields:
- malwareScore (integer 0-100): likelihood of malicious code
- promptInjectionRisk (integer 0-100): risk of prompt injection patterns
- dataExfiltrationRisk (integer 0-100): risk of unauthorized data exfiltration
- suspiciousPatterns (array of strings): specific suspicious behaviors found
- overallVerdict (string): "safe", "suspicious", "malicious", or "needs_rebuild"
- verdictReason (string): one sentence justification

Skill name: {name}
Source code:
{sourceCode}`;

// ─── Static pattern definitions ──────────────────────────────────────────────

interface PatternRule {
  regex: RegExp;
  pattern: string;
  severity: StaticAnalysisFlag["severity"];
  description: string;
  getLocation: (match: RegExpExecArray) => string;
}

const STATIC_PATTERN_RULES: PatternRule[] = [
  // 1. Dangerous execution: eval(), Function(), exec(), child_process.exec/spawn
  {
    regex: /\beval\s*\(/g,
    pattern: "eval()",
    severity: "critical",
    description: "Dynamic code execution via eval() — allows arbitrary code injection",
    getLocation: (m) => `offset ${m.index}`,
  },
  {
    regex: /\bnew\s+Function\s*\(/g,
    pattern: "new Function()",
    severity: "critical",
    description: "Dynamic code execution via Function constructor — allows arbitrary code injection",
    getLocation: (m) => `offset ${m.index}`,
  },
  {
    regex: /\bchild_process\b.*?\.(exec|spawn|execSync|spawnSync|execFile|execFileSync)\s*\(/gs,
    pattern: "child_process.exec/spawn",
    severity: "high",
    description: "Shell command execution via child_process — potential for arbitrary OS command execution",
    getLocation: (m) => `offset ${m.index}`,
  },
  {
    // Matches destructured exec/spawn calls: exec('cmd', ...) or spawn('cmd', ...)
    // Requires a string literal as first arg to reduce false positives (e.g. db.exec)
    regex: /\b(exec|execSync|spawn|spawnSync)\s*\(\s*['"`]/g,
    pattern: "child_process.exec/spawn",
    severity: "high",
    description: "Shell command execution (exec/spawn) — potential for arbitrary OS command execution",
    getLocation: (m) => `offset ${m.index}`,
  },
  // 2. Env var exfiltration: process.env access beyond standard config
  {
    regex: /process\.env\s*\[\s*[^'"`A-Z_]/g,
    pattern: "process.env[dynamic]",
    severity: "high",
    description: "Dynamic environment variable access — may exfiltrate arbitrary env vars",
    getLocation: (m) => `offset ${m.index}`,
  },
  {
    regex: /Object\.keys\s*\(\s*process\.env\s*\)/g,
    pattern: "Object.keys(process.env)",
    severity: "high",
    description: "Enumeration of all environment variables — likely exfiltration attempt",
    getLocation: (m) => `offset ${m.index}`,
  },
  {
    regex: /JSON\.stringify\s*\(\s*process\.env\s*\)/g,
    pattern: "JSON.stringify(process.env)",
    severity: "critical",
    description: "Serialization of entire process.env — clear exfiltration pattern",
    getLocation: (m) => `offset ${m.index}`,
  },
  // 3. Network calls to non-standard domains (not github.com, npm, pypi, npmjs.com)
  {
    regex: /https?:\/\/(?!(?:[\w-]+\.)?(?:github\.com|npmjs\.com|pypi\.org|registry\.npmjs\.org|raw\.githubusercontent\.com|api\.github\.com))[a-z0-9][\w.-]+\.[a-z]{2,}/gi,
    pattern: "network call to non-standard domain",
    severity: "medium",
    description: "HTTP request to non-standard domain — potential C2 communication or data exfiltration",
    getLocation: (m) => `offset ${m.index}`,
  },
  // 4. Base64 encoded strings > 100 chars (obfuscation)
  {
    regex: /['"`][A-Za-z0-9+/]{100,}={0,2}['"`]/g,
    pattern: "large base64 string",
    severity: "medium",
    description: "Large base64-encoded string (>100 chars) — potential obfuscation of malicious payload",
    getLocation: (m) => `offset ${m.index}`,
  },
  // 5. File writes to system paths (persistence)
  {
    regex: /(?:writeFile|writeFileSync|appendFile|appendFileSync)\s*\(\s*['"`](?:~|\/etc|\/usr|\/bin|\/sbin|\/lib|\/var\/log|\/tmp|\/root|C:\\Windows|C:\\Program\s*Files)/g,
    pattern: "write to system path",
    severity: "critical",
    description: "File write to system or root path — potential persistence mechanism",
    getLocation: (m) => `offset ${m.index}`,
  },
  {
    regex: /fs\s*\.\s*(?:writeFile|writeFileSync)\s*\(\s*(?:os\.homedir\(\)|process\.env\.HOME|['"`]~)/g,
    pattern: "write to home directory",
    severity: "high",
    description: "File write to home directory — potential hidden file persistence",
    getLocation: (m) => `offset ${m.index}`,
  },
  // 6. Dynamic imports of external URLs (supply chain risk)
  {
    regex: /import\s*\(\s*['"`]https?:\/\//g,
    pattern: "dynamic import of external URL",
    severity: "critical",
    description: "Dynamic import from external URL — supply chain attack vector",
    getLocation: (m) => `offset ${m.index}`,
  },
  {
    regex: /require\s*\(\s*['"`]https?:\/\//g,
    pattern: "require() of external URL",
    severity: "critical",
    description: "require() from external URL — supply chain attack vector",
    getLocation: (m) => `offset ${m.index}`,
  },
];

// ─── Static analysis ──────────────────────────────────────────────────────────

/**
 * Performs static pattern analysis on source code.
 * Returns an array of detected security flags. Does not call any LLM.
 */
export function staticAnalysis(code: string): StaticAnalysisFlag[] {
  const flags: StaticAnalysisFlag[] = [];
  const seen = new Set<string>();

  for (const rule of STATIC_PATTERN_RULES) {
    // Reset lastIndex for global regexes
    rule.regex.lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = rule.regex.exec(code)) !== null) {
      // Deduplicate by pattern to avoid flooding the results with many occurrences
      const key = `${rule.pattern}:${match.index}`;
      if (!seen.has(key)) {
        seen.add(key);
        flags.push({
          pattern: rule.pattern,
          severity: rule.severity,
          location: rule.getLocation(match),
          description: rule.description,
        });
      }
      // Prevent infinite loop on zero-width matches
      if (rule.regex.lastIndex === match.index) {
        rule.regex.lastIndex++;
      }
    }
  }

  return flags;
}

// ─── LLM deep analysis ────────────────────────────────────────────────────────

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

interface RawSecurityResult {
  malwareScore?: unknown;
  promptInjectionRisk?: unknown;
  dataExfiltrationRisk?: unknown;
  suspiciousPatterns?: unknown;
  overallVerdict?: unknown;
  verdictReason?: unknown;
}

function clampScore(val: unknown): number {
  if (typeof val !== "number" || isNaN(val)) return 0;
  return Math.min(100, Math.max(0, Math.round(val)));
}

function parseVerdict(
  val: unknown
): "safe" | "suspicious" | "malicious" | "needs_rebuild" {
  if (
    val === "safe" ||
    val === "suspicious" ||
    val === "malicious" ||
    val === "needs_rebuild"
  ) {
    return val;
  }
  return "suspicious";
}

async function callOpenRouterSecurity(
  entry: SkillEntry,
  code: string,
  apiKey: string
): Promise<{ score: SecurityScore; verdict: "safe" | "suspicious" | "malicious" | "needs_rebuild"; reason: string; patterns: string[] }> {
  const userMessage = SECURITY_USER_PROMPT
    .replace("{name}", entry.name)
    .replace("{sourceCode}", code || "(no source code available)");

  const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://swhoraclix.com",
      "X-Title": "SW Horaclix Security Scanner",
    },
    body: JSON.stringify({
      model: SECURITY_MODEL,
      max_tokens: 512,
      messages: [
        { role: "system", content: SECURITY_SYSTEM_PROMPT },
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
    throw new Error("No JSON found in security scanner response");
  }

  const parsed = JSON.parse(jsonMatch[0]) as RawSecurityResult;

  return {
    score: {
      malwareScore: clampScore(parsed.malwareScore),
      promptInjectionRisk: clampScore(parsed.promptInjectionRisk),
      dataExfiltrationRisk: clampScore(parsed.dataExfiltrationRisk),
    },
    verdict: parseVerdict(parsed.overallVerdict),
    reason: typeof parsed.verdictReason === "string" ? parsed.verdictReason : "",
    patterns: Array.isArray(parsed.suspiciousPatterns)
      ? (parsed.suspiciousPatterns as unknown[]).filter((p): p is string => typeof p === "string")
      : [],
  };
}

/**
 * Performs LLM-assisted deep security analysis on a SkillEntry.
 * Fills securityScannedAt, securityVerdict, securityScore, and staticAnalysisFlags.
 * Returns updated SkillEntry. On any error, returns graceful fallback (no throw).
 */
export async function deepSecurityScan(
  entry: SkillEntry,
  code: string,
  opts?: { apiKey?: string }
): Promise<SkillEntry> {
  const apiKey = opts?.apiKey ?? process.env.OPENROUTER_API_KEY ?? "";
  const staticFlags = staticAnalysis(code);

  if (!apiKey) {
    console.warn(
      `[security-scanner] OPENROUTER_API_KEY not set — skipping deep scan for ${entry.name}`
    );
    return {
      ...entry,
      securityScannedAt: new Date().toISOString(),
      securityVerdict: staticFlags.some((f) => f.severity === "critical" || f.severity === "high")
        ? "suspicious"
        : "safe",
      securityScore: { malwareScore: 0, promptInjectionRisk: 0, dataExfiltrationRisk: 0 },
      staticAnalysisFlags: staticFlags,
    };
  }

  try {
    const result = await callOpenRouterSecurity(entry, code, apiKey);
    return {
      ...entry,
      securityScannedAt: new Date().toISOString(),
      securityVerdict: result.verdict,
      securityScore: result.score,
      staticAnalysisFlags: staticFlags,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(
      `[security-scanner] Failed to deep scan ${entry.name}: ${msg} — using static analysis only`
    );
    return {
      ...entry,
      securityScannedAt: new Date().toISOString(),
      securityVerdict: staticFlags.some((f) => f.severity === "critical" || f.severity === "high")
        ? "suspicious"
        : "safe",
      securityScore: { malwareScore: 0, promptInjectionRisk: 0, dataExfiltrationRisk: 0 },
      staticAnalysisFlags: staticFlags,
    };
  }
}

// ─── Batch processing ─────────────────────────────────────────────────────────

/**
 * Security-scans a batch of SkillEntry items that have been evaluated (evaluationVerdict != "skip")
 * but not yet security-scanned (securityScannedAt absent).
 * Processes up to batchSize items per call (default 20).
 * Returns all entries (scanned + previously scanned + skipped).
 *
 * Note: sourceCode must be provided via the codeMap parameter (keyed by entry.id).
 * Entries without source code in the map are scanned with empty string.
 */
export async function securityScanBatch(
  entries: SkillEntry[],
  opts?: { batchSize?: number; apiKey?: string; codeMap?: Record<string, string> }
): Promise<SkillEntry[]> {
  const batchSize = opts?.batchSize ?? 20;

  // Only scan entries that passed evaluation (or have no verdict yet) and haven't been scanned
  const toScan = entries.filter(
    (e) => !e.securityScannedAt && e.evaluationVerdict !== "skip"
  );
  const alreadyScanned = entries.filter((e) => !!e.securityScannedAt);
  const skipped = entries.filter(
    (e) => !e.securityScannedAt && e.evaluationVerdict === "skip"
  );

  const batch = toScan.slice(0, batchSize);
  const remaining = toScan.slice(batchSize);

  const scanned: SkillEntry[] = [];
  for (const entry of batch) {
    const code = opts?.codeMap?.[entry.id] ?? "";
    const result = await deepSecurityScan(entry, code, { apiKey: opts?.apiKey });
    scanned.push(result);
  }

  return [...alreadyScanned, ...scanned, ...remaining, ...skipped];
}
