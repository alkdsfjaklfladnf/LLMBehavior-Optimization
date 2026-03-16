import * as fs from "fs";
import * as path from "path";
import { parseMinimaxConfig, DEFAULT_BASE_URL, MINIMAX_ADAPTER_TYPE } from "./config";
import type {
  AdapterEnvironmentTestContext,
  AdapterEnvironmentTestResult,
  AdapterEnvironmentCheck,
} from "./types";

export async function testEnvironment(
  ctx: AdapterEnvironmentTestContext
): Promise<AdapterEnvironmentTestResult> {
  const checks: AdapterEnvironmentCheck[] = [];
  const cfg = parseMinimaxConfig(ctx.config);
  const now = new Date().toISOString();

  // --- API key ---
  if (!cfg.apiKey) {
    checks.push({
      code: "apikey_missing",
      level: "error",
      message: "apiKey is not configured",
      hint: "Set adapterConfig.apiKey to your Minimax API key",
    });
  } else {
    checks.push({
      code: "apikey_set",
      level: "info",
      message: "Minimax API key is configured",
    });
  }

  // --- Base URL ---
  if (cfg.baseUrl !== DEFAULT_BASE_URL) {
    checks.push({
      code: "base_url_custom",
      level: "info",
      message: `Using custom base URL: ${cfg.baseUrl}`,
    });
  } else {
    checks.push({
      code: "base_url_default",
      level: "info",
      message: `Using default base URL: ${cfg.baseUrl}`,
    });
  }

  // --- Model ---
  checks.push({
    code: "model_configured",
    level: "info",
    message: `Model: ${cfg.model}`,
    detail: cfg.model.toLowerCase().includes("flash")
      ? "Flash variant — 1000 req/day free tier"
      : cfg.model.toLowerCase().includes("pro")
      ? "Pro variant — 100 req/day"
      : null,
  });

  // --- cwd ---
  if (!path.isAbsolute(cfg.cwd)) {
    checks.push({
      code: "cwd_relative",
      level: "warn",
      message: `cwd is not an absolute path: ${cfg.cwd}`,
      hint: "Use an absolute path for cwd to avoid confusion across sessions",
    });
  } else if (!fs.existsSync(cfg.cwd)) {
    checks.push({
      code: "cwd_missing",
      level: "error",
      message: `Working directory does not exist: ${cfg.cwd}`,
      hint: "Create the directory or update adapterConfig.cwd",
    });
  } else {
    const stat = fs.statSync(cfg.cwd);
    if (!stat.isDirectory()) {
      checks.push({
        code: "cwd_not_dir",
        level: "error",
        message: `cwd path exists but is not a directory: ${cfg.cwd}`,
      });
    } else {
      checks.push({
        code: "cwd_ok",
        level: "info",
        message: `Working directory exists: ${cfg.cwd}`,
      });
    }
  }

  // --- Tool call limit warning ---
  if (cfg.maxToolCalls >= 15) {
    checks.push({
      code: "tool_call_limit_max",
      level: "warn",
      message: `maxToolCalls is set to ${cfg.maxToolCalls} (Minimax hard limit is 15)`,
      hint:
        "Reserve at least 1 call for complete_task. Set maxToolCalls to 14 or lower.",
    });
  } else {
    checks.push({
      code: "tool_call_limit_ok",
      level: "info",
      message: `maxToolCalls: ${cfg.maxToolCalls} (within safe range)`,
      detail:
        "Minimax M2.5 hard limit is 15 internal tool calls. This adapter pre-loads Paperclip context server-side, so all calls are available for actual work.",
    });
  }

  // --- Connectivity test (if API key is set) ---
  if (cfg.apiKey) {
    try {
      const testUrl = `${cfg.baseUrl}/text/chatcompletion_v2`;
      const res = await fetch(testUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          "Content-Type": "application/json",
          ...(cfg.groupId ? { GroupId: cfg.groupId } : {}),
        },
        body: JSON.stringify({
          model: cfg.model,
          messages: [{ role: "user", content: "ping" }],
          max_tokens: 10,
        }),
        signal: AbortSignal.timeout(10_000),
      });

      if (res.ok) {
        checks.push({
          code: "api_reachable",
          level: "info",
          message: "Minimax API is reachable and authenticated",
        });
      } else {
        const body = await res.text().catch(() => "");
        if (res.status === 401 || res.status === 403) {
          checks.push({
            code: "api_auth_failed",
            level: "error",
            message: `Minimax API authentication failed (HTTP ${res.status})`,
            detail: body.slice(0, 300),
            hint: "Check your apiKey and groupId configuration",
          });
        } else {
          checks.push({
            code: "api_error",
            level: "warn",
            message: `Minimax API returned HTTP ${res.status}`,
            detail: body.slice(0, 300),
          });
        }
      }
    } catch (err: unknown) {
      const e = err as { message?: string; name?: string };
      checks.push({
        code: "api_unreachable",
        level: "warn",
        message: `Could not reach Minimax API: ${e.message ?? String(err)}`,
        hint:
          e.name === "TimeoutError"
            ? "Request timed out. Check your network connection."
            : "Verify baseUrl and network connectivity.",
      });
    }
  }

  const hasError = checks.some((c) => c.level === "error");
  const hasWarn = checks.some((c) => c.level === "warn");
  const status = hasError ? "fail" : hasWarn ? "warn" : "pass";

  return {
    adapterType: MINIMAX_ADAPTER_TYPE,
    status,
    checks,
    testedAt: now,
  };
}
