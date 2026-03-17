import type {
  AdapterExecutionContext,
  AdapterExecutionResult,
  MinimaxApiConfig,
  MinimaxMessage,
  MinimaxApiResponse,
  TaskCompletionSignal,
} from "./types";
import { MINIMAX_TOOLS, executeTool } from "./tools";
import { parseMinimaxConfig } from "./config";

// ---------------------------------------------------------------------------
// Paperclip task context (fetched from API)
// ---------------------------------------------------------------------------

interface PaperclipTask {
  identifier: string;
  title: string;
  description: string;
  status: string;
  priority: string;
}

interface PaperclipComment {
  body: string;
  authorAgentId?: string | null;
  createdAt: string;
}

async function fetchTaskContext(
  paperclipApiUrl: string,
  authToken: string,
  taskId: string
): Promise<{ task: PaperclipTask; comments: PaperclipComment[] }> {
  const headers = {
    Authorization: `Bearer ${authToken}`,
    "Content-Type": "application/json",
  };

  const [taskRes, commentsRes] = await Promise.all([
    fetch(`${paperclipApiUrl}/api/issues/${taskId}`, { headers }),
    fetch(`${paperclipApiUrl}/api/issues/${taskId}/comments`, { headers }),
  ]);

  if (!taskRes.ok) {
    throw new Error(`Failed to fetch task ${taskId}: ${taskRes.status}`);
  }
  if (!commentsRes.ok) {
    throw new Error(`Failed to fetch comments for ${taskId}: ${commentsRes.status}`);
  }

  const task = (await taskRes.json()) as PaperclipTask;
  const comments = (await commentsRes.json()) as PaperclipComment[];
  return { task, comments };
}

async function updatePaperclipTask(
  paperclipApiUrl: string,
  authToken: string,
  runId: string,
  taskId: string,
  signal: TaskCompletionSignal
): Promise<void> {
  const res = await fetch(`${paperclipApiUrl}/api/issues/${taskId}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${authToken}`,
      "X-Paperclip-Run-Id": runId,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      status: signal.status,
      comment: signal.comment,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Failed to update task ${taskId} to ${signal.status}: ${res.status} ${body}`
    );
  }
}

// ---------------------------------------------------------------------------
// System prompt builder
// ---------------------------------------------------------------------------

function buildSystemPrompt(
  cfg: MinimaxApiConfig,
  task: PaperclipTask,
  comments: PaperclipComment[],
  agentName: string
): string {
  const recentComments =
    comments.length > 0
      ? comments
          .slice(-3)
          .map(
            (c) =>
              `[${new Date(c.createdAt).toISOString()}] ${c.authorAgentId ?? "user"}: ${c.body}`
          )
          .join("\n\n")
      : "(no comments)";

  const template = cfg.promptTemplate ?? DEFAULT_PROMPT_TEMPLATE;
  return template
    .replace(/\{\{agent\.name\}\}/g, agentName)
    .replace(/\{\{task\.identifier\}\}/g, task.identifier)
    .replace(/\{\{task\.title\}\}/g, task.title)
    .replace(/\{\{task\.description\}\}/g, task.description)
    .replace(/\{\{task\.status\}\}/g, task.status)
    .replace(/\{\{task\.priority\}\}/g, task.priority)
    .replace(/\{\{recent_comments\}\}/g, recentComments)
    .replace(/\{\{cwd\}\}/g, cfg.cwd)
    .replace(/\{\{max_tool_calls\}\}/g, String(cfg.maxToolCalls));
}

const DEFAULT_PROMPT_TEMPLATE = `You are {{agent.name}}, a Paperclip AI worker agent.

## Your current task

**{{task.identifier}}**: {{task.title}}
Priority: {{task.priority}} | Status: {{task.status}}

### Description
{{task.description}}

### Recent comments
{{recent_comments}}

## Working directory
{{cwd}}

## Rules
- You have a maximum of {{max_tool_calls}} total tool calls in this session — use them wisely.
- Read files you need BEFORE making changes.
- Call \`complete_task\` at the end — this is the ONLY way to report your outcome.
  - Use \`done\` if work is complete.
  - Use \`blocked\` if you need human input (explain exactly what you need).
- Keep bash commands simple; avoid interactive commands.
- Output is limited to 8192 characters per response — be concise.
- Do NOT try to call the Paperclip API directly — it is handled for you.`;

// ---------------------------------------------------------------------------
// Minimax API caller
// ---------------------------------------------------------------------------

async function callMinimax(
  cfg: MinimaxApiConfig,
  messages: MinimaxMessage[],
  onLog: (stream: "stdout" | "stderr", chunk: string) => Promise<void>
): Promise<MinimaxApiResponse> {
  const url = `${cfg.baseUrl}/chat/completions`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${cfg.apiKey}`,
  };
  if (cfg.groupId) {
    headers["GroupId"] = cfg.groupId;
  }

  const body = {
    model: cfg.model,
    messages,
    tools: MINIMAX_TOOLS,
    tool_choice: "auto",
    max_tokens: 8192,
  };

  await onLog("stdout", `[minimax] POST ${url} model=${cfg.model}\n`);

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  const json = (await res.json()) as MinimaxApiResponse;

  if (!res.ok || json.error) {
    const errMsg = json.error?.message ?? `HTTP ${res.status}`;
    throw new Error(`Minimax API error: ${errMsg}`);
  }

  return json;
}

// ---------------------------------------------------------------------------
// Main execute function
// ---------------------------------------------------------------------------

export async function execute(
  ctx: AdapterExecutionContext
): Promise<AdapterExecutionResult> {
  const { runId, agent, config, context, onLog, authToken } = ctx;

  const cfg = parseMinimaxConfig(config);
  const taskId =
    typeof context["taskId"] === "string"
      ? context["taskId"]
      : typeof context["issueId"] === "string"
      ? context["issueId"]
      : null;

  const paperclipApiUrl =
    typeof context["paperclipApiUrl"] === "string"
      ? context["paperclipApiUrl"]
      : process.env["PAPERCLIP_API_URL"] ?? "http://127.0.0.1:3100";

  const token = authToken ?? cfg.apiKey;

  await onLog(
    "stdout",
    `[minimax-api] Starting run ${runId} for agent ${agent.name}\n`
  );

  // -------------------------------------------------------------------------
  // Step 1: Build system prompt
  // If promptTemplate contains {{task.identifier}}, it needs variable
  // substitution. If it does NOT (bridge pre-built it), use it as-is.
  // -------------------------------------------------------------------------

  let taskContext: string;
  let taskForUpdate: { id: string } | null = null;

  const isPreBuiltPrompt =
    cfg.promptTemplate && !cfg.promptTemplate.includes("{{task.identifier}}");

  if (isPreBuiltPrompt) {
    // Bridge already pre-fetched everything — use the prompt directly
    taskContext = cfg.promptTemplate!;
    taskForUpdate = taskId ? { id: taskId } : null;
    await onLog("stdout", "[minimax-api] Using pre-built context from bridge\n");
  } else if (taskId && token) {
    try {
      const { task, comments } = await fetchTaskContext(
        paperclipApiUrl,
        token,
        taskId
      );
      taskContext = buildSystemPrompt(cfg, task, comments, agent.name);
      taskForUpdate = { id: taskId };
      await onLog("stdout", `[minimax-api] Loaded task ${task.identifier}\n`);
    } catch (err: unknown) {
      const e = err as { message?: string };
      await onLog(
        "stderr",
        `[minimax-api] Warning: could not fetch task context: ${e.message ?? String(err)}\n`
      );
      taskContext = buildFallbackPrompt(agent.name, cfg);
    }
  } else {
    await onLog(
      "stdout",
      "[minimax-api] No taskId in context — running without task context\n"
    );
    taskContext = buildFallbackPrompt(agent.name, cfg);
  }

  // -------------------------------------------------------------------------
  // Step 2: Tool call loop
  // -------------------------------------------------------------------------

  const messages: MinimaxMessage[] = [
    { role: "system", content: taskContext },
    {
      role: "user",
      content:
        "Please begin working on the task. Call complete_task when done.",
    },
  ];

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let toolCallCount = 0;
  let completionSignal: TaskCompletionSignal | null = null;
  let exitCode = 0;
  let errorMessage: string | null = null;
  let lastAssistantText = "";
  const startedAt = Date.now();

  try {
    while (toolCallCount < cfg.maxToolCalls) {
      const elapsed = (Date.now() - startedAt) / 1000;
      if (elapsed > cfg.timeoutSec) {
        await onLog("stderr", "[minimax-api] Timeout reached\n");
        exitCode = 1;
        errorMessage = `Timeout after ${cfg.timeoutSec}s`;
        break;
      }

      let apiResponse: MinimaxApiResponse;
      try {
        apiResponse = await callMinimax(cfg, messages, onLog);
      } catch (err: unknown) {
        const e = err as { message?: string };
        await onLog("stderr", `[minimax-api] API error: ${e.message ?? String(err)}\n`);
        exitCode = 1;
        errorMessage = e.message ?? String(err);
        break;
      }

      if (apiResponse.usage) {
        totalInputTokens += apiResponse.usage.prompt_tokens;
        totalOutputTokens += apiResponse.usage.completion_tokens;
      }

      const choice = apiResponse.choices[0];
      if (!choice) {
        await onLog("stderr", "[minimax-api] Empty choices in response\n");
        exitCode = 1;
        errorMessage = "Empty response from Minimax API";
        break;
      }

      const assistantMsg = choice.message;
      messages.push(assistantMsg);

      if (assistantMsg.content) {
        lastAssistantText = assistantMsg.content;
        await onLog("stdout", `[assistant] ${assistantMsg.content}\n`);
      }

      // No tool calls — model is done
      if (!assistantMsg.tool_calls || assistantMsg.tool_calls.length === 0) {
        await onLog("stdout", "[minimax-api] Model finished (no tool calls)\n");
        break;
      }

      // Execute each tool call
      for (const toolCall of assistantMsg.tool_calls) {
        if (toolCallCount >= cfg.maxToolCalls) {
          await onLog(
            "stderr",
            `[minimax-api] Max tool calls (${cfg.maxToolCalls}) reached\n`
          );
          break;
        }

        toolCallCount++;
        const toolName = toolCall.function.name;
        let toolArgs: Record<string, unknown> = {};

        try {
          toolArgs = JSON.parse(toolCall.function.arguments) as Record<
            string,
            unknown
          >;
        } catch {
          await onLog("stderr", `[minimax-api] Failed to parse args for ${toolName}\n`);
        }

        await onLog(
          "stdout",
          `[tool:${toolName}] (call ${toolCallCount}/${cfg.maxToolCalls}) args=${JSON.stringify(toolArgs)}\n`
        );

        const result = executeTool(toolName, toolArgs, cfg.cwd);

        await onLog(
          "stdout",
          `[tool:${toolName}] result: ${result.output.slice(0, 200)}${result.output.length > 200 ? "..." : ""}\n`
        );

        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: result.output,
        });

        if (result.completionSignal) {
          completionSignal = result.completionSignal;
          await onLog(
            "stdout",
            `[minimax-api] Task completion signaled: ${completionSignal.status}\n`
          );
          break;
        }
      }

      if (completionSignal) break;
    }
  } catch (err: unknown) {
    const e = err as { message?: string };
    exitCode = 1;
    errorMessage = e.message ?? String(err);
    await onLog("stderr", `[minimax-api] Unexpected error: ${errorMessage}\n`);
  }

  // -------------------------------------------------------------------------
  // Step 3: Update Paperclip task
  // -------------------------------------------------------------------------

  if (taskForUpdate && token) {
    const signal: TaskCompletionSignal = completionSignal ?? {
      status: exitCode === 0 ? "done" : "blocked",
      comment:
        errorMessage
          ? `## Error\n\nRun ended with an error: ${errorMessage}`
          : toolCallCount >= cfg.maxToolCalls
          ? `## Blocked — tool call limit reached\n\nRun exhausted the ${cfg.maxToolCalls}-call limit without completing the task.\n\nLast assistant message:\n${lastAssistantText}`
          : `## Complete\n\n${lastAssistantText || "Run finished without explicit completion signal."}`,
    };

    try {
      await updatePaperclipTask(
        paperclipApiUrl,
        token,
        runId,
        taskForUpdate.id,
        signal
      );
      await onLog(
        "stdout",
        `[minimax-api] Updated task to ${signal.status}\n`
      );
    } catch (err: unknown) {
      const e = err as { message?: string };
      await onLog(
        "stderr",
        `[minimax-api] Failed to update task: ${e.message ?? String(err)}\n`
      );
    }
  }

  return {
    exitCode,
    signal: null,
    timedOut: errorMessage?.includes("Timeout") ?? false,
    errorMessage,
    usage: {
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens,
    },
    model: cfg.model,
    provider: "minimax",
    summary:
      completionSignal?.comment?.slice(0, 500) ??
      lastAssistantText.slice(0, 500) ??
      null,
    resultJson: {
      toolCallCount,
      maxToolCalls: cfg.maxToolCalls,
      completionStatus: completionSignal?.status ?? null,
    },
  };
}

function buildFallbackPrompt(agentName: string, cfg: MinimaxApiConfig): string {
  return `You are ${agentName}, a Paperclip AI worker agent.
Working directory: ${cfg.cwd}
You have up to ${cfg.maxToolCalls} tool calls available.
Call complete_task when done or blocked.`;
}
