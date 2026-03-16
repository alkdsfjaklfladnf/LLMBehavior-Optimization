/**
 * Types for the minimax_api Paperclip adapter.
 *
 * Compatible with @paperclipai/adapter-utils interfaces but self-contained
 * so this package can live outside the Paperclip monorepo.
 */

// ---------------------------------------------------------------------------
// Paperclip adapter contract interfaces
// ---------------------------------------------------------------------------

export interface AdapterAgent {
  id: string;
  companyId: string;
  name: string;
  adapterType: string;
  adapterConfig: Record<string, unknown>;
}

export interface AdapterRuntime {
  sessionId?: string | null;
  sessionParams?: Record<string, unknown> | null;
  sessionDisplayId?: string | null;
  taskKey?: string | null;
}

export interface AdapterExecutionContext {
  runId: string;
  agent: AdapterAgent;
  runtime: AdapterRuntime;
  config: Record<string, unknown>;
  context: Record<string, unknown>;
  onLog: (stream: "stdout" | "stderr", chunk: string) => Promise<void>;
  onMeta?: (meta: AdapterInvocationMeta) => Promise<void>;
  authToken?: string;
}

export interface AdapterExecutionResult {
  exitCode: number | null;
  signal: string | null;
  timedOut: boolean;
  errorMessage?: string | null;
  usage?: UsageSummary;
  sessionId?: string | null;
  sessionParams?: Record<string, unknown> | null;
  sessionDisplayId?: string | null;
  provider?: string | null;
  model?: string | null;
  costUsd?: number | null;
  resultJson?: Record<string, unknown> | null;
  summary?: string | null;
  clearSession?: boolean;
}

export interface UsageSummary {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens?: number;
}

export interface AdapterInvocationMeta {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
  model?: string;
  provider?: string;
}

export interface AdapterEnvironmentTestContext {
  companyId: string;
  adapterType: string;
  config: Record<string, unknown>;
}

export type AdapterEnvironmentCheckLevel = "info" | "warn" | "error";
export type AdapterEnvironmentTestStatus = "pass" | "warn" | "fail";

export interface AdapterEnvironmentCheck {
  code: string;
  level: AdapterEnvironmentCheckLevel;
  message: string;
  detail?: string | null;
  hint?: string | null;
}

export interface AdapterEnvironmentTestResult {
  adapterType: string;
  status: AdapterEnvironmentTestStatus;
  checks: AdapterEnvironmentCheck[];
  testedAt: string;
}

// ---------------------------------------------------------------------------
// Minimax adapter config
// ---------------------------------------------------------------------------

export interface MinimaxApiConfig {
  /** Minimax API key — required */
  apiKey: string;
  /** Minimax Group ID — required for some endpoints */
  groupId?: string;
  /** API base URL. Defaults to https://api.minimaxi.chat/v1 */
  baseUrl: string;
  /** Model to use. Defaults to MiniMax-Text-01 */
  model: string;
  /** Working directory for bash/file tools */
  cwd: string;
  /** Run timeout in seconds. Default 120 */
  timeoutSec: number;
  /** Max tool calls per run. Hard upper bound is 15. Default 14 */
  maxToolCalls: number;
  /** System prompt template. Supports {{agent.name}}, {{task.*}}, etc. */
  promptTemplate?: string;
}

// ---------------------------------------------------------------------------
// Minimax API wire types
// ---------------------------------------------------------------------------

export interface MinimaxMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: MinimaxToolCall[];
  tool_call_id?: string;
  name?: string;
}

export interface MinimaxToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export interface MinimaxTool {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface MinimaxChoice {
  message: MinimaxMessage;
  finish_reason: "stop" | "tool_calls" | "length" | "content_filter" | string;
}

export interface MinimaxApiResponse {
  id: string;
  choices: MinimaxChoice[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens?: number;
  };
  model?: string;
  error?: { message: string; type?: string; code?: string };
}

// ---------------------------------------------------------------------------
// Internal task result from complete_task tool call
// ---------------------------------------------------------------------------

export interface TaskCompletionSignal {
  status: "done" | "blocked";
  comment: string;
}
