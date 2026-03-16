/**
 * minimax_api — Paperclip adapter for Minimax M2.5 and compatible models.
 *
 * Key design:
 * - API-based (not CLI): calls Minimax's OpenAI-compatible chat completions API
 * - Adapter-assisted heartbeat: Paperclip API plumbing runs server-side;
 *   Minimax's 15-call budget is spent entirely on actual work tools
 * - Tool set: bash, read_file, write_file, complete_task (4 tools)
 * - No session state: each run is stateless
 *
 * Integration:
 *   1. Add @paperclipai/adapter-minimax-api to server/package.json
 *   2. Register in server/src/adapters/registry.ts
 *   3. Register in ui/src/adapters/registry.ts
 *   4. Register in cli/src/adapters/registry.ts
 */

export { MINIMAX_ADAPTER_TYPE as type } from "./config";
export { execute } from "./execute";
export { testEnvironment } from "./test";

export const label = "Minimax API";

export const models = [
  { id: "MiniMax-Text-01", label: "MiniMax Text 01" },
  { id: "abab6.5s-chat", label: "abab6.5s Chat" },
  { id: "abab6.5-chat", label: "abab6.5 Chat" },
  { id: "abab5.5-chat", label: "abab5.5 Chat (legacy)" },
];

export const agentConfigurationDoc = `# minimax_api agent configuration

Adapter: minimax_api

## Overview

Calls the Minimax API directly (OpenAI-compatible format). The adapter handles
all Paperclip API plumbing server-side — fetching task context, injecting it
into the system prompt, and posting results back. Minimax's 15-call budget is
spent entirely on actual work tools (bash, read_file, write_file, complete_task).

## Use when:
- The task is small and well-scoped (< 10 work operations)
- You need a fast, cheap worker for simple research or data tasks
- You want to leverage Minimax's speed (blazing fast responses)
- The task can be described completely upfront without back-and-forth

## Don't use when:
- The task requires more than ~12 tool calls to complete
- The task involves complex multi-file refactoring or debugging
- You need session continuity across multiple heartbeats
- The task requires reading lots of large files (context hallucinates)
- You need creative or novel reasoning (Minimax performs worse here)

## The 15-call constraint

Minimax M2.5 allows a maximum of 15 internal tool calls per API request.
This adapter reserves 1 call for complete_task, leaving 14 for work.
The adapter does NOT use any of these calls for Paperclip API calls —
those are handled server-side before invoking Minimax.

Good tasks (≤10 tool calls):
- Summarize a file → read_file(1) + complete_task(1) = 2 calls
- Run tests and report → bash(1-3) + complete_task(1) = 2-4 calls
- Patch a single file → read_file(1) + write_file(1) + complete_task(1) = 3 calls
- Quick research → bash(2-4) + complete_task(1) = 3-5 calls

Bad tasks (>14 tool calls):
- Multi-file refactor
- Build + test + debug cycle
- Complex feature implementation

## Core config fields

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| apiKey | string | required | Minimax API key |
| groupId | string | optional | Minimax Group ID (required for some accounts) |
| baseUrl | string | https://api.minimaxi.chat/v1 | API base URL |
| model | string | MiniMax-Text-01 | Model ID to use |
| cwd | string | required | Absolute working directory for bash/file tools |
| maxToolCalls | number | 14 | Max tool calls per run (hard limit: 15) |
| timeoutSec | number | 120 | Run timeout in seconds |
| promptTemplate | string | built-in | System prompt template. Supports {{agent.name}}, {{task.identifier}}, {{task.title}}, {{task.description}}, {{recent_comments}}, {{cwd}}, {{max_tool_calls}} |

## Minimax rate limits

| Model | Rate limit |
|-------|-----------|
| MiniMax-Text-01 | 300 req / 5h |
| Other models | Varies |

## Security notes

- apiKey is injected as config — never put it in promptTemplate
- bash tool runs commands with the Paperclip server process's permissions
- File operations are relative to cwd — absolute paths are also accepted
`;

// No session codec — minimax_api is stateless
export const sessionCodec = null;
