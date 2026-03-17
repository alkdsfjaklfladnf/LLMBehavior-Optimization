/**
 * MiniMax Bridge Server for Paperclip's HTTP adapter.
 *
 * Pre-fetches ALL context (task, comments, agent instructions, key files)
 * and injects it into the system prompt so MiniMax spends 0 calls on
 * orientation and all 14 on actual work.
 *
 * Usage:
 *   MINIMAX_API_KEY=... node dist/adapters/minimax-api/bridge.js
 *
 * Paperclip agent config:
 *   adapterType: "http"
 *   adapterConfig.url: "http://127.0.0.1:3101/run"
 */

import * as http from "http";
import * as fs from "fs";
import { execute } from "./execute";
import type { AdapterExecutionContext } from "./types";

const PORT = Number(process.env["MINIMAX_BRIDGE_PORT"] ?? 3101);
const MINIMAX_API_KEY = process.env["MINIMAX_API_KEY"] ?? "";
const DEFAULT_CWD = process.env["MINIMAX_CWD"] ?? "/Users/main/AI Projects NEW";
const DEFAULT_MODEL = process.env["MINIMAX_MODEL"] ?? "MiniMax-M2.5";
const PAPERCLIP_API_URL =
  process.env["PAPERCLIP_API_URL"] ?? "http://127.0.0.1:3100";

if (!MINIMAX_API_KEY) {
  console.error("[bridge] MINIMAX_API_KEY is required");
  process.exit(1);
}

// -------------------------------------------------------------------------
// Pre-fetch helpers — all context gathering happens HERE, not in MiniMax
// -------------------------------------------------------------------------

interface TaskInfo {
  id: string;
  identifier: string;
  title: string;
  description: string;
  status: string;
  priority: string;
}

interface CommentInfo {
  body: string;
  authorAgentId?: string | null;
  createdAt: string;
}

interface AgentInfo {
  name: string;
  instructionsFilePath?: string;
  cwd?: string;
}

async function fetchAgent(agentId: string): Promise<AgentInfo & { companyId: string }> {
  try {
    const res = await fetch(`${PAPERCLIP_API_URL}/api/agents/${agentId}`, {
      headers: { "Content-Type": "application/json" },
    });
    if (!res.ok) return { name: "MiniMax Worker", companyId: "" };
    const data = (await res.json()) as Record<string, unknown>;
    const cfg = (data["adapterConfig"] as Record<string, unknown>) || {};
    return {
      name: (data["name"] as string) || "MiniMax Worker",
      companyId: (data["companyId"] as string) || "",
      instructionsFilePath: cfg["instructionsFilePath"] as string | undefined,
      cwd: cfg["cwd"] as string | undefined,
    };
  } catch {
    return { name: "MiniMax Worker", companyId: "" };
  }
}

async function fetchAllTasks(
  agentId: string,
  companyId: string
): Promise<TaskInfo[]> {
  try {
    const res = await fetch(
      `${PAPERCLIP_API_URL}/api/companies/${companyId}/issues?assigneeAgentId=${agentId}&status=todo,in_progress,blocked`,
      { headers: { "Content-Type": "application/json" } }
    );
    if (!res.ok) return [];
    return (await res.json()) as TaskInfo[];
  } catch {
    return [];
  }
}

async function fetchComments(taskId: string): Promise<CommentInfo[]> {
  try {
    const res = await fetch(
      `${PAPERCLIP_API_URL}/api/issues/${taskId}/comments`,
      { headers: { "Content-Type": "application/json" } }
    );
    if (!res.ok) return [];
    return (await res.json()) as CommentInfo[];
  } catch {
    return [];
  }
}

function readFileIfExists(filePath: string, maxChars = 8000): string {
  try {
    const content = fs.readFileSync(filePath, "utf8");
    if (content.length > maxChars) {
      return content.slice(0, maxChars) + "\n... (truncated)";
    }
    return content;
  } catch {
    return "";
  }
}

// -------------------------------------------------------------------------
// Build the mega system prompt with ALL pre-fetched context
// -------------------------------------------------------------------------

function buildFullContextPrompt(
  agent: AgentInfo,
  tasks: TaskInfo[],
  primaryTask: TaskInfo | null,
  comments: CommentInfo[],
  cwd: string,
  maxToolCalls: number
): string {
  const sections: string[] = [];

  // Agent instructions (pre-loaded — no need for MiniMax to read_file)
  if (agent.instructionsFilePath) {
    const instructions = readFileIfExists(agent.instructionsFilePath);
    if (instructions) {
      sections.push(`## Agent Instructions\n\n${instructions}`);
    }
  }

  // Primary task with full details
  if (primaryTask) {
    const commentBlock =
      comments.length > 0
        ? comments
            .slice(-5)
            .map(
              (c) =>
                `[${new Date(c.createdAt).toISOString()}] ${c.authorAgentId ?? "user"}: ${c.body}`
            )
            .join("\n\n")
        : "(no comments)";

    sections.push(
      `## YOUR CURRENT TASK — work on this NOW\n\n` +
        `**${primaryTask.identifier}**: ${primaryTask.title}\n` +
        `Priority: ${primaryTask.priority} | Status: ${primaryTask.status}\n\n` +
        `### Description\n${primaryTask.description}\n\n` +
        `### Comments\n${commentBlock}`
    );
  }

  // Other assigned tasks (for awareness, not action)
  const otherTasks = tasks.filter(
    (t) => !primaryTask || t.id !== primaryTask.id
  );
  if (otherTasks.length > 0) {
    const list = otherTasks
      .map((t) => `- ${t.identifier} (${t.status}): ${t.title}`)
      .join("\n");
    sections.push(
      `## Other assigned tasks (for awareness only — focus on the task above)\n\n${list}`
    );
  }

  // Napkin (pre-loaded)
  const napkin = readFileIfExists(`${cwd}/agents/intern-engineer/napkin.md`);
  if (napkin) {
    sections.push(`## Your Napkin (pre-loaded)\n\n${napkin}`);
  }

  // Shared napkin
  const sharedNapkin = readFileIfExists(`${cwd}/.claude/napkin.md`);
  if (sharedNapkin) {
    sections.push(`## Shared Company Napkin (pre-loaded)\n\n${sharedNapkin}`);
  }

  // Git status (pre-loaded)
  let gitStatus = "";
  try {
    const { execSync } = require("child_process");
    gitStatus = execSync("git status --short && echo '---' && git log --oneline -5", {
      cwd,
      encoding: "utf8",
      timeout: 5000,
    });
  } catch { /* ignore */ }
  if (gitStatus) {
    sections.push(`## Git Status (pre-loaded)\n\n\`\`\`\n${gitStatus}\`\`\``);
  }

  // Rules
  sections.push(
    `## Working Directory\n${cwd}\n\n` +
      `## CRITICAL Rules\n` +
      `- You have exactly ${maxToolCalls} tool calls. EVERY call must advance the task. ZERO calls on reading context — it's all above.\n` +
      `- Start implementing IMMEDIATELY. Do not read napkin, AGENTS.md, or git log — they are pre-loaded above.\n` +
      `- Call \`complete_task\` as your LAST call to report outcome.\n` +
      `- Use \`done\` if work is complete, \`blocked\` if you cannot proceed.\n` +
      `- Do NOT call the Paperclip API — task updates are handled for you.\n` +
      `- Keep bash commands simple; avoid interactive commands.\n` +
      `- If you need to read a source file before editing it, that counts as 1 call. Plan accordingly.`
  );

  return sections.join("\n\n---\n\n");
}

// -------------------------------------------------------------------------
// HTTP server
// -------------------------------------------------------------------------

interface PaperclipHttpPayload {
  agentId: string;
  runId: string;
  context: Record<string, unknown>;
}

const server = http.createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/run") {
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "Not found. POST /run" }));
    return;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }

  let payload: PaperclipHttpPayload;
  try {
    payload = JSON.parse(
      Buffer.concat(chunks).toString("utf8")
    ) as PaperclipHttpPayload;
  } catch {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "Invalid JSON" }));
    return;
  }

  const { agentId, runId, context } = payload;
  console.log(`[bridge] Received run ${runId} for agent ${agentId}`);

  // Respond 200 immediately
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ ok: true, runId }));

  // -----------------------------------------------------------------------
  // Pre-fetch ALL context before invoking MiniMax
  // -----------------------------------------------------------------------

  const agent = await fetchAgent(agentId);
  const cwd = agent.cwd || DEFAULT_CWD;
  const companyId = agent.companyId || (context["companyId"] as string) || "";
  const maxToolCalls = 14;

  // Fetch all assigned tasks
  const tasks = await fetchAllTasks(agentId, companyId);

  // Pick the primary task: prefer in_progress, then todo with highest priority
  const priorityOrder: Record<string, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };
  const inProgress = tasks.filter((t) => t.status === "in_progress");
  const todo = tasks
    .filter((t) => t.status === "todo")
    .sort(
      (a, b) =>
        (priorityOrder[a.priority] ?? 9) - (priorityOrder[b.priority] ?? 9)
    );
  const primaryTask = inProgress[0] || todo[0] || null;

  if (!primaryTask) {
    console.log(`[bridge] No tasks assigned to ${agentId} — skipping run`);
    return;
  }

  // Fetch comments for primary task
  const comments = await fetchComments(primaryTask.id);

  console.log(
    `[bridge] Pre-fetched: agent=${agent.name}, task=${primaryTask.identifier} (${primaryTask.status}), ${comments.length} comments, ${tasks.length} total tasks`
  );

  // Build the mega prompt
  const systemPrompt = buildFullContextPrompt(
    agent,
    tasks,
    primaryTask,
    comments,
    cwd,
    maxToolCalls
  );

  // Override the prompt template in config so execute() uses our pre-built one
  const ctx: AdapterExecutionContext = {
    runId,
    agent: {
      id: agentId,
      companyId,
      name: agent.name,
      adapterType: "minimax_api",
      adapterConfig: {},
    },
    runtime: {},
    config: {
      apiKey: MINIMAX_API_KEY,
      baseUrl: "https://api.minimax.io/v1",
      model: DEFAULT_MODEL,
      cwd,
      maxToolCalls,
      timeoutSec: 180,
      // Inject our pre-built prompt as the template — bypasses execute()'s fetch
      promptTemplate: systemPrompt,
    },
    context: {
      ...context,
      paperclipApiUrl: PAPERCLIP_API_URL,
      taskId: primaryTask.id,
    },
    onLog: async (stream, chunk) => {
      const prefix = stream === "stderr" ? "[err]" : "[out]";
      process.stdout.write(`${prefix} ${chunk}`);
    },
  };

  try {
    const result = await execute(ctx);
    console.log(
      `[bridge] Run ${runId} finished: exit=${result.exitCode} task=${primaryTask.identifier} tools=${(result.resultJson as Record<string, unknown>)?.["toolCallCount"] ?? "?"}`
    );
  } catch (err) {
    console.error(`[bridge] Run ${runId} crashed: ${err}`);
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[minimax-bridge] Listening on http://127.0.0.1:${PORT}/run`);
  console.log(`[minimax-bridge] Model: ${DEFAULT_MODEL}`);
  console.log(`[minimax-bridge] CWD: ${DEFAULT_CWD}`);
  console.log(`[minimax-bridge] Pre-fetches: tasks, comments, instructions, napkin, git status`);
});
