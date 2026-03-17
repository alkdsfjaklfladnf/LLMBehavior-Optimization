/**
 * SWH Telegram Bot — Two-way steering for Paperclip workforce.
 *
 * Incoming: User sends message → creates Paperclip issue assigned to CEO
 * Outgoing: Polls CEO responses → forwards back to Telegram
 * Digest: /digest command or scheduled → summarizes all activity
 *
 * Usage:
 *   TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=... node dist/telegram/bot.js
 */

import * as https from "https";
import * as http from "http";

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const BOT_TOKEN = process.env["TELEGRAM_BOT_TOKEN"] ?? "";
const CHAT_ID = process.env["TELEGRAM_CHAT_ID"] ?? "";
const PAPERCLIP_API = process.env["PAPERCLIP_API_URL"] ?? "http://127.0.0.1:3100";
const COMPANY_ID = process.env["PAPERCLIP_COMPANY_ID"] ?? "3fffb530-5e8e-4cc9-8f66-46a4ca8dd2d4";
const CEO_ID = process.env["CEO_AGENT_ID"] ?? "22960ba2-0791-43d7-bd44-c2ec2097a0b1";
const POLL_INTERVAL_MS = 3000;
const RESPONSE_CHECK_MS = 15000;

if (!BOT_TOKEN || !CHAT_ID) {
  console.error("[bot] TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are required");
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Telegram API helpers
// ---------------------------------------------------------------------------

function telegramApi(method: string, body?: Record<string, unknown>): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const url = `https://api.telegram.org/bot${BOT_TOKEN}/${method}`;
    const postData = body ? JSON.stringify(body) : "";
    const opts = {
      method: body ? "POST" : "GET",
      headers: body
        ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(postData) }
        : {},
    };

    const req = https.request(url, opts, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString()) as Record<string, unknown>);
        } catch {
          reject(new Error(`Invalid JSON from Telegram API: ${method}`));
        }
      });
    });
    req.on("error", reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function sendTelegram(text: string, parseMode = "Markdown"): Promise<void> {
  await telegramApi("sendMessage", {
    chat_id: CHAT_ID,
    text,
    parse_mode: parseMode,
  });
}

// ---------------------------------------------------------------------------
// Paperclip API helpers
// ---------------------------------------------------------------------------

function paperclipFetch(path: string, options?: { method?: string; body?: unknown }): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const url = new URL(`${PAPERCLIP_API}${path}`);
    const method = options?.method ?? "GET";
    const postData = options?.body ? JSON.stringify(options.body) : "";

    const reqOpts: http.RequestOptions = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        "Content-Type": "application/json",
        ...(postData ? { "Content-Length": Buffer.byteLength(postData) } : {}),
      },
    };

    const req = http.request(reqOpts, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString()));
        } catch {
          resolve(null);
        }
      });
    });
    req.on("error", reject);
    if (postData) req.write(postData);
    req.end();
  });
}

// ---------------------------------------------------------------------------
// Core: Create issue from Telegram message → assign to CEO
// ---------------------------------------------------------------------------

interface TrackedDirective {
  issueId: string;
  identifier: string;
  lastCommentCount: number;
  createdAt: number;
}

const activeDirectives: Map<string, TrackedDirective> = new Map();

async function handleDirective(text: string): Promise<void> {
  console.log(`[bot] Directive received: "${text.slice(0, 80)}..."`);

  // Create Paperclip issue assigned to CEO
  const issue = (await paperclipFetch(`/api/companies/${COMPANY_ID}/issues`, {
    method: "POST",
    body: {
      title: text.length > 80 ? text.slice(0, 77) + "..." : text,
      description: `## Board Directive (via Telegram)\n\n${text}`,
      priority: "high",
      assigneeAgentId: CEO_ID,
      projectId: null, // CEO will assign to project
    },
  })) as Record<string, unknown> | null;

  if (!issue || !issue["id"]) {
    await sendTelegram("Failed to create issue. Paperclip may be down.");
    return;
  }

  const identifier = issue["identifier"] as string;
  const issueId = issue["id"] as string;

  console.log(`[bot] Created ${identifier} assigned to CEO`);
  await sendTelegram(`Got it. Created *${identifier}* — CEO will process on next heartbeat.`);

  // Wake CEO
  await paperclipFetch(`/api/agents/${CEO_ID}/wakeup`, { method: "POST", body: {} });

  // Track for response polling
  activeDirectives.set(issueId, {
    issueId,
    identifier,
    lastCommentCount: 0,
    createdAt: Date.now(),
  });
}

// ---------------------------------------------------------------------------
// Core: Poll for CEO responses on tracked directives
// ---------------------------------------------------------------------------

async function checkResponses(): Promise<void> {
  for (const [issueId, directive] of activeDirectives) {
    // Expire after 2 hours
    if (Date.now() - directive.createdAt > 2 * 60 * 60 * 1000) {
      activeDirectives.delete(issueId);
      continue;
    }

    try {
      const comments = (await paperclipFetch(
        `/api/issues/${issueId}/comments`
      )) as Array<Record<string, unknown>>;

      if (!Array.isArray(comments)) continue;

      // New comments since last check
      if (comments.length > directive.lastCommentCount) {
        const newComments = comments.slice(directive.lastCommentCount);
        directive.lastCommentCount = comments.length;

        for (const comment of newComments) {
          const authorId = comment["authorAgentId"] as string | null;
          if (!authorId) continue; // Skip user comments

          // Get agent name
          let agentName = "Agent";
          try {
            const agent = (await paperclipFetch(
              `/api/agents/${authorId}`
            )) as Record<string, unknown>;
            agentName = (agent["name"] as string) || "Agent";
          } catch { /* ignore */ }

          const body = (comment["body"] as string) || "";
          // Truncate to Telegram's limit
          const truncated = body.length > 3500 ? body.slice(0, 3500) + "\n...(truncated)" : body;

          await sendTelegram(
            `*${directive.identifier}* — ${agentName}:\n\n${truncated}`,
            "Markdown"
          );
        }
      }

      // Check if issue is done
      const issue = (await paperclipFetch(
        `/api/issues/${issueId}`
      )) as Record<string, unknown>;
      const status = issue["status"] as string;

      if (status === "done") {
        await sendTelegram(`*${directive.identifier}* completed.`);
        activeDirectives.delete(issueId);
      } else if (status === "blocked") {
        // Don't remove — keep tracking for unblock
      }
    } catch (err) {
      console.error(`[bot] Error checking ${directive.identifier}:`, err);
    }
  }
}

// ---------------------------------------------------------------------------
// Digest: Summarize recent activity
// ---------------------------------------------------------------------------

async function generateDigest(): Promise<string> {
  const runs = (await paperclipFetch(
    `/api/companies/${COMPANY_ID}/heartbeat-runs?limit=50`
  )) as Array<Record<string, unknown>>;

  const issues = (await paperclipFetch(
    `/api/companies/${COMPANY_ID}/issues?status=done,in_progress,blocked,todo`
  )) as Array<Record<string, unknown>>;

  if (!Array.isArray(runs) || !Array.isArray(issues)) {
    return "Could not fetch activity data.";
  }

  // Recent runs (last 6 hours)
  const sixHoursAgo = Date.now() - 6 * 60 * 60 * 1000;
  const recentRuns = runs.filter(
    (r) => new Date(r["createdAt"] as string).getTime() > sixHoursAgo
  );

  // Get agent names
  const agents = (await paperclipFetch(
    `/api/companies/${COMPANY_ID}/agents`
  )) as Array<Record<string, unknown>>;
  const idToName: Record<string, string> = {};
  if (Array.isArray(agents)) {
    agents.forEach((a) => {
      idToName[a["id"] as string] = a["name"] as string;
    });
  }

  // Count by status
  const succeeded = recentRuns.filter((r) => r["status"] === "succeeded").length;
  const failed = recentRuns.filter((r) => r["status"] === "failed").length;
  const running = recentRuns.filter((r) => r["status"] === "running").length;

  // Issues by status
  const done = issues.filter((i) => i["status"] === "done");
  const blocked = issues.filter((i) => i["status"] === "blocked");
  const inProgress = issues.filter((i) => i["status"] === "in_progress");
  const todo = issues.filter((i) => i["status"] === "todo");

  // Recently completed (last 6h)
  const recentlyDone = done.filter(
    (i) =>
      i["completedAt"] &&
      new Date(i["completedAt"] as string).getTime() > sixHoursAgo
  );

  // Agent activity
  const agentRuns: Record<string, number> = {};
  recentRuns.forEach((r) => {
    const name = idToName[r["agentId"] as string] || "Unknown";
    agentRuns[name] = (agentRuns[name] || 0) + 1;
  });

  const agentActivity = Object.entries(agentRuns)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => `  ${name}: ${count} runs`)
    .join("\n");

  const completedList =
    recentlyDone.length > 0
      ? recentlyDone
          .map((i) => `  ${i["identifier"]}: ${(i["title"] as string).slice(0, 50)}`)
          .join("\n")
      : "  (none)";

  const blockedList =
    blocked.length > 0
      ? blocked
          .map((i) => `  ${i["identifier"]}: ${(i["title"] as string).slice(0, 50)}`)
          .join("\n")
      : "  (none)";

  return [
    `📊 *SWH Digest*`,
    ``,
    `*Heartbeats (6h):* ${succeeded} ok, ${failed} failed, ${running} running`,
    `*Issues:* ${todo.length} todo, ${inProgress.length} in progress, ${blocked.length} blocked, ${done.length} done`,
    ``,
    `*Completed:*`,
    completedList,
    ``,
    `*Blocked:*`,
    blockedList,
    ``,
    `*Agent activity:*`,
    agentActivity || "  (no activity)",
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Telegram polling loop (long-poll for incoming messages)
// ---------------------------------------------------------------------------

let lastUpdateId = 0;

async function pollTelegram(): Promise<void> {
  try {
    const result = await telegramApi("getUpdates", {
      offset: lastUpdateId + 1,
      timeout: 30,
      allowed_updates: ["message"],
    });

    const updates = (result["result"] as Array<Record<string, unknown>>) || [];

    for (const update of updates) {
      lastUpdateId = update["update_id"] as number;
      const message = update["message"] as Record<string, unknown> | undefined;
      if (!message) continue;

      const from = message["from"] as Record<string, unknown> | undefined;
      const userId = String(from?.["id"] ?? "");
      const text = (message["text"] as string) || "";

      // Only accept from authorized user
      if (userId !== CHAT_ID) {
        console.log(`[bot] Ignored message from unauthorized user: ${userId}`);
        continue;
      }

      // Handle commands
      if (text === "/digest" || text === "/status") {
        const digest = await generateDigest();
        await sendTelegram(digest);
      } else if (text === "/ping") {
        await sendTelegram("Pong. Paperclip is " + (await isPaperclipUp() ? "up" : "down") + ".");
      } else if (text === "/agents") {
        const agents = (await paperclipFetch(
          `/api/companies/${COMPANY_ID}/agents`
        )) as Array<Record<string, unknown>>;
        if (Array.isArray(agents)) {
          const list = agents
            .filter((a) => a["status"] !== "terminated")
            .map((a) => {
              const cfg = a["adapterConfig"] as Record<string, unknown> || {};
              return `${a["name"]}: ${a["status"]} (${cfg["model"] || a["adapterType"]})`;
            })
            .join("\n");
          await sendTelegram(`*Agents:*\n${list}`);
        }
      } else if (text.startsWith("/")) {
        await sendTelegram(
          "*Commands:*\n" +
          "/digest — Activity summary\n" +
          "/agents — Agent status\n" +
          "/ping — Check Paperclip\n\n" +
          "Or just type a directive and I'll route it to CEO."
        );
      } else if (text.trim().length > 0) {
        // Treat as a directive for CEO
        await handleDirective(text);
      }
    }
  } catch (err) {
    console.error("[bot] Poll error:", err);
  }
}

async function isPaperclipUp(): Promise<boolean> {
  try {
    const result = await paperclipFetch(`/api/companies/${COMPANY_ID}/agents`);
    return Array.isArray(result);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  console.log("[telegram-bot] Starting...");
  console.log(`[telegram-bot] Chat ID: ${CHAT_ID}`);
  console.log(`[telegram-bot] Paperclip: ${PAPERCLIP_API}`);

  // Verify bot token
  const me = await telegramApi("getMe");
  const botInfo = me["result"] as Record<string, unknown>;
  console.log(`[telegram-bot] Bot: @${botInfo?.["username"]} (${botInfo?.["first_name"]})`);

  await sendTelegram("🟢 SWH Bot online. Send directives or /digest for status.");

  // Polling loops
  const pollLoop = async (): Promise<void> => {
    while (true) {
      await pollTelegram();
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    }
  };

  const responseLoop = async (): Promise<void> => {
    while (true) {
      await checkResponses();
      await new Promise((r) => setTimeout(r, RESPONSE_CHECK_MS));
    }
  };

  // Run both loops
  await Promise.all([pollLoop(), responseLoop()]);
}

main().catch((err) => {
  console.error("[telegram-bot] Fatal:", err);
  process.exit(1);
});
