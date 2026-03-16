import type { MinimaxApiConfig } from "./types";

export const MINIMAX_ADAPTER_TYPE = "minimax_api";
export const DEFAULT_BASE_URL = "https://api.minimaxi.chat/v1";
export const DEFAULT_MODEL = "MiniMax-Text-01";
export const DEFAULT_TIMEOUT_SEC = 120;
export const MAX_ALLOWED_TOOL_CALLS = 15;
export const DEFAULT_MAX_TOOL_CALLS = 14; // 1 reserved for complete_task

export function parseMinimaxConfig(
  raw: Record<string, unknown>
): MinimaxApiConfig {
  const apiKey = asString(raw["apiKey"]) ?? asString(raw["api_key"]) ?? "";
  const groupId =
    asString(raw["groupId"]) ?? asString(raw["group_id"]) ?? undefined;
  const baseUrl =
    asString(raw["baseUrl"]) ??
    asString(raw["base_url"]) ??
    DEFAULT_BASE_URL;
  const model = asString(raw["model"]) ?? DEFAULT_MODEL;
  const cwd = asString(raw["cwd"]) ?? process.cwd();
  const timeoutSec = clamp(
    asNumber(raw["timeoutSec"]) ?? asNumber(raw["timeout_sec"]) ?? DEFAULT_TIMEOUT_SEC,
    10,
    600
  );
  const maxToolCalls = clamp(
    asNumber(raw["maxToolCalls"]) ??
      asNumber(raw["max_tool_calls"]) ??
      DEFAULT_MAX_TOOL_CALLS,
    1,
    MAX_ALLOWED_TOOL_CALLS
  );
  const promptTemplate = asString(raw["promptTemplate"]) ?? undefined;

  return {
    apiKey,
    groupId,
    baseUrl,
    model,
    cwd,
    timeoutSec,
    maxToolCalls,
    promptTemplate,
  };
}

function asString(val: unknown): string | null {
  return typeof val === "string" && val.length > 0 ? val : null;
}

function asNumber(val: unknown): number | null {
  return typeof val === "number" && isFinite(val) ? val : null;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}
