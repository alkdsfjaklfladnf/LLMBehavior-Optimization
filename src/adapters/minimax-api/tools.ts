import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import type { MinimaxTool, TaskCompletionSignal } from "./types";

// ---------------------------------------------------------------------------
// Tool definitions (sent to Minimax in every API call)
// ---------------------------------------------------------------------------

export const MINIMAX_TOOLS: MinimaxTool[] = [
  {
    type: "function",
    function: {
      name: "bash",
      description:
        "Execute a shell command in the working directory. Returns stdout + stderr (truncated to 6000 chars). Use for running tests, building, reading directory listings, git operations, etc.",
      parameters: {
        type: "object",
        properties: {
          cmd: {
            type: "string",
            description:
              "Shell command to run. Keep it short — output is truncated.",
          },
          timeout_sec: {
            type: "number",
            description:
              "Max seconds to wait before killing the process. Default 30.",
          },
        },
        required: ["cmd"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "read_file",
      description:
        "Read a file and return its contents. Path can be absolute or relative to the working directory. Content is truncated to 7000 chars from the start.",
      parameters: {
        type: "object",
        properties: {
          file_path: {
            type: "string",
            description: "Path to the file to read.",
          },
          offset_lines: {
            type: "number",
            description:
              "Start reading from this line number (1-indexed). Default 1.",
          },
          max_lines: {
            type: "number",
            description: "Maximum number of lines to return. Default 200.",
          },
        },
        required: ["file_path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "write_file",
      description:
        "Write content to a file, creating it (and any parent directories) if it does not exist. Overwrites existing content. Path can be absolute or relative to the working directory.",
      parameters: {
        type: "object",
        properties: {
          file_path: {
            type: "string",
            description: "Path to the file to write.",
          },
          content: {
            type: "string",
            description: "Full content to write to the file.",
          },
        },
        required: ["file_path", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "complete_task",
      description:
        "Signal that you have finished the task (or are blocked). MUST be called at the end of your work. This is the only way to report your outcome — if you do not call this, the task will be marked as an error.",
      parameters: {
        type: "object",
        properties: {
          status: {
            type: "string",
            enum: ["done", "blocked"],
            description:
              "`done` if work is complete, `blocked` if you cannot proceed and need human input.",
          },
          comment: {
            type: "string",
            description:
              "Markdown comment summarizing what was done, or what is blocking you and what is needed to unblock.",
          },
        },
        required: ["status", "comment"],
      },
    },
  },
];

// ---------------------------------------------------------------------------
// Tool executor
// ---------------------------------------------------------------------------

export interface ToolExecutionResult {
  output: string;
  isError: boolean;
  /** Set when complete_task is called */
  completionSignal?: TaskCompletionSignal;
}

/** Execute a single tool call and return the result string for Minimax. */
export function executeTool(
  toolName: string,
  args: Record<string, unknown>,
  cwd: string
): ToolExecutionResult {
  switch (toolName) {
    case "bash":
      return executeBash(args, cwd);
    case "read_file":
      return executeReadFile(args, cwd);
    case "write_file":
      return executeWriteFile(args, cwd);
    case "complete_task":
      return executeCompleteTask(args);
    default:
      return {
        output: `Unknown tool: ${toolName}`,
        isError: true,
      };
  }
}

const MAX_OUTPUT_CHARS = 6000;
const MAX_FILE_CHARS = 7000;

function executeBash(
  args: Record<string, unknown>,
  cwd: string
): ToolExecutionResult {
  const cmd = typeof args["cmd"] === "string" ? args["cmd"] : "";
  if (!cmd) {
    return { output: "Error: cmd is required", isError: true };
  }

  const timeoutSec =
    typeof args["timeout_sec"] === "number" ? args["timeout_sec"] : 30;
  const timeoutMs = Math.min(timeoutSec * 1000, 60_000);

  try {
    const stdout = execSync(cmd, {
      cwd,
      timeout: timeoutMs,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env },
    });
    const output = truncate(stdout, MAX_OUTPUT_CHARS);
    return { output: output || "(empty output)", isError: false };
  } catch (err: unknown) {
    const e = err as {
      stdout?: Buffer | string;
      stderr?: Buffer | string;
      message?: string;
      killed?: boolean;
    };
    const stdout =
      e.stdout ? (Buffer.isBuffer(e.stdout) ? e.stdout.toString() : e.stdout) : "";
    const stderr =
      e.stderr ? (Buffer.isBuffer(e.stderr) ? e.stderr.toString() : e.stderr) : "";
    const combined = [stdout, stderr].filter(Boolean).join("\n").trim();
    const detail = e.killed
      ? `(process killed after ${timeoutSec}s timeout)`
      : e.message ?? "command failed";
    const output = truncate(combined || detail, MAX_OUTPUT_CHARS);
    return { output, isError: true };
  }
}

function executeReadFile(
  args: Record<string, unknown>,
  cwd: string
): ToolExecutionResult {
  const filePath = typeof args["file_path"] === "string" ? args["file_path"] : "";
  if (!filePath) {
    return { output: "Error: file_path is required", isError: true };
  }

  const resolvedPath = path.isAbsolute(filePath)
    ? filePath
    : path.join(cwd, filePath);

  try {
    const content = fs.readFileSync(resolvedPath, "utf8");
    const lines = content.split("\n");
    const offsetLines =
      typeof args["offset_lines"] === "number"
        ? Math.max(1, args["offset_lines"])
        : 1;
    const maxLines =
      typeof args["max_lines"] === "number" ? args["max_lines"] : 200;

    const slice = lines.slice(offsetLines - 1, offsetLines - 1 + maxLines);
    const output = slice.join("\n");
    const truncated = truncate(output, MAX_FILE_CHARS);

    const lineNote =
      lines.length > offsetLines - 1 + maxLines
        ? `\n... (${lines.length - (offsetLines - 1 + maxLines)} more lines)`
        : "";

    return { output: truncated + lineNote, isError: false };
  } catch (err: unknown) {
    const e = err as { code?: string; message?: string };
    const msg =
      e.code === "ENOENT"
        ? `File not found: ${resolvedPath}`
        : `Error reading file: ${e.message ?? String(err)}`;
    return { output: msg, isError: true };
  }
}

function executeWriteFile(
  args: Record<string, unknown>,
  cwd: string
): ToolExecutionResult {
  const filePath = typeof args["file_path"] === "string" ? args["file_path"] : "";
  const content = typeof args["content"] === "string" ? args["content"] : "";

  if (!filePath) {
    return { output: "Error: file_path is required", isError: true };
  }

  const resolvedPath = path.isAbsolute(filePath)
    ? filePath
    : path.join(cwd, filePath);

  try {
    const dir = path.dirname(resolvedPath);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(resolvedPath, content, "utf8");
    return {
      output: `Written ${content.length} bytes to ${resolvedPath}`,
      isError: false,
    };
  } catch (err: unknown) {
    const e = err as { message?: string };
    return {
      output: `Error writing file: ${e.message ?? String(err)}`,
      isError: true,
    };
  }
}

function executeCompleteTask(
  args: Record<string, unknown>
): ToolExecutionResult {
  const status = args["status"] === "blocked" ? "blocked" : "done";
  const comment =
    typeof args["comment"] === "string" ? args["comment"] : "(no comment)";

  return {
    output: `Task marked as ${status}.`,
    isError: false,
    completionSignal: { status, comment },
  };
}

function truncate(s: string, maxChars: number): string {
  if (s.length <= maxChars) return s;
  return s.slice(0, maxChars) + `\n... (truncated, ${s.length - maxChars} chars omitted)`;
}
