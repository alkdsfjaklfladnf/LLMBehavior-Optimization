import * as path from "path";
import * as os from "os";
import * as fs from "fs";
import { executeTool } from "../../src/adapters/minimax-api/tools";
import { parseMinimaxConfig, DEFAULT_BASE_URL, DEFAULT_MODEL, DEFAULT_MAX_TOOL_CALLS } from "../../src/adapters/minimax-api/config";
import { testEnvironment } from "../../src/adapters/minimax-api/test";

// ---------------------------------------------------------------------------
// parseMinimaxConfig
// ---------------------------------------------------------------------------

describe("parseMinimaxConfig", () => {
  it("returns defaults for empty config", () => {
    const cfg = parseMinimaxConfig({});
    expect(cfg.baseUrl).toBe(DEFAULT_BASE_URL);
    expect(cfg.model).toBe(DEFAULT_MODEL);
    expect(cfg.maxToolCalls).toBe(DEFAULT_MAX_TOOL_CALLS);
    expect(cfg.timeoutSec).toBe(120);
    expect(cfg.apiKey).toBe("");
  });

  it("reads camelCase and snake_case config fields", () => {
    const cfg1 = parseMinimaxConfig({ apiKey: "key1", groupId: "grp1", baseUrl: "http://custom", model: "m1", cwd: "/tmp", maxToolCalls: 10, timeoutSec: 60 });
    expect(cfg1.apiKey).toBe("key1");
    expect(cfg1.groupId).toBe("grp1");
    expect(cfg1.baseUrl).toBe("http://custom");
    expect(cfg1.model).toBe("m1");
    expect(cfg1.cwd).toBe("/tmp");
    expect(cfg1.maxToolCalls).toBe(10);
    expect(cfg1.timeoutSec).toBe(60);

    const cfg2 = parseMinimaxConfig({ api_key: "key2", group_id: "grp2", max_tool_calls: 8, timeout_sec: 90 });
    expect(cfg2.apiKey).toBe("key2");
    expect(cfg2.groupId).toBe("grp2");
    expect(cfg2.maxToolCalls).toBe(8);
    expect(cfg2.timeoutSec).toBe(90);
  });

  it("clamps maxToolCalls between 1 and 15", () => {
    expect(parseMinimaxConfig({ maxToolCalls: 0 }).maxToolCalls).toBe(1);
    expect(parseMinimaxConfig({ maxToolCalls: 20 }).maxToolCalls).toBe(15);
    expect(parseMinimaxConfig({ maxToolCalls: 7 }).maxToolCalls).toBe(7);
  });

  it("clamps timeoutSec between 10 and 600", () => {
    expect(parseMinimaxConfig({ timeoutSec: 1 }).timeoutSec).toBe(10);
    expect(parseMinimaxConfig({ timeoutSec: 9999 }).timeoutSec).toBe(600);
    expect(parseMinimaxConfig({ timeoutSec: 300 }).timeoutSec).toBe(300);
  });
});

// ---------------------------------------------------------------------------
// executeTool — bash
// ---------------------------------------------------------------------------

describe("executeTool bash", () => {
  it("runs a simple command", () => {
    const result = executeTool("bash", { cmd: "echo hello" }, process.cwd());
    expect(result.isError).toBe(false);
    expect(result.output).toContain("hello");
    expect(result.completionSignal).toBeUndefined();
  });

  it("returns error output on failing command", () => {
    const result = executeTool("bash", { cmd: "exit 1" }, process.cwd());
    expect(result.isError).toBe(true);
  });

  it("truncates long output", () => {
    // Generate a string longer than 6000 chars
    const result = executeTool("bash", { cmd: "python3 -c \"print('x'*8000)\"" }, process.cwd());
    expect(result.output.length).toBeLessThanOrEqual(6200); // 6000 + truncation note
  });

  it("handles missing cmd gracefully", () => {
    const result = executeTool("bash", {}, process.cwd());
    expect(result.isError).toBe(true);
    expect(result.output).toContain("cmd is required");
  });
});

// ---------------------------------------------------------------------------
// executeTool — read_file
// ---------------------------------------------------------------------------

describe("executeTool read_file", () => {
  let tmpDir: string;
  let tmpFile: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "minimax-test-"));
    tmpFile = path.join(tmpDir, "test.txt");
    fs.writeFileSync(tmpFile, "line1\nline2\nline3\nline4\nline5\n");
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("reads a file by absolute path", () => {
    const result = executeTool("read_file", { file_path: tmpFile }, tmpDir);
    expect(result.isError).toBe(false);
    expect(result.output).toContain("line1");
    expect(result.output).toContain("line5");
  });

  it("reads a file by relative path", () => {
    const result = executeTool("read_file", { file_path: "test.txt" }, tmpDir);
    expect(result.isError).toBe(false);
    expect(result.output).toContain("line1");
  });

  it("supports offset_lines and max_lines", () => {
    const result = executeTool("read_file", { file_path: tmpFile, offset_lines: 2, max_lines: 2 }, tmpDir);
    expect(result.isError).toBe(false);
    expect(result.output).toContain("line2");
    expect(result.output).toContain("line3");
    expect(result.output).not.toContain("line1");
    expect(result.output).not.toContain("line5");
  });

  it("returns error for missing file", () => {
    const result = executeTool("read_file", { file_path: "/nonexistent/file.txt" }, tmpDir);
    expect(result.isError).toBe(true);
    expect(result.output).toContain("File not found");
  });

  it("returns error for missing file_path", () => {
    const result = executeTool("read_file", {}, tmpDir);
    expect(result.isError).toBe(true);
    expect(result.output).toContain("file_path is required");
  });
});

// ---------------------------------------------------------------------------
// executeTool — write_file
// ---------------------------------------------------------------------------

describe("executeTool write_file", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "minimax-test-"));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("writes a new file", () => {
    const filePath = path.join(tmpDir, "output.txt");
    const result = executeTool("write_file", { file_path: filePath, content: "hello world" }, tmpDir);
    expect(result.isError).toBe(false);
    expect(fs.readFileSync(filePath, "utf8")).toBe("hello world");
  });

  it("creates parent directories", () => {
    const filePath = path.join(tmpDir, "subdir", "nested", "file.txt");
    const result = executeTool("write_file", { file_path: filePath, content: "nested" }, tmpDir);
    expect(result.isError).toBe(false);
    expect(fs.readFileSync(filePath, "utf8")).toBe("nested");
  });

  it("uses relative path from cwd", () => {
    const result = executeTool("write_file", { file_path: "relative.txt", content: "relative content" }, tmpDir);
    expect(result.isError).toBe(false);
    const written = fs.readFileSync(path.join(tmpDir, "relative.txt"), "utf8");
    expect(written).toBe("relative content");
  });

  it("overwrites existing file", () => {
    const filePath = path.join(tmpDir, "existing.txt");
    fs.writeFileSync(filePath, "old content");
    executeTool("write_file", { file_path: filePath, content: "new content" }, tmpDir);
    expect(fs.readFileSync(filePath, "utf8")).toBe("new content");
  });

  it("returns error for missing file_path", () => {
    const result = executeTool("write_file", { content: "data" }, tmpDir);
    expect(result.isError).toBe(true);
    expect(result.output).toContain("file_path is required");
  });
});

// ---------------------------------------------------------------------------
// executeTool — complete_task
// ---------------------------------------------------------------------------

describe("executeTool complete_task", () => {
  it("returns done signal with comment", () => {
    const result = executeTool("complete_task", { status: "done", comment: "All tests pass." }, "/tmp");
    expect(result.isError).toBe(false);
    expect(result.completionSignal).toEqual({ status: "done", comment: "All tests pass." });
  });

  it("returns blocked signal", () => {
    const result = executeTool("complete_task", { status: "blocked", comment: "Need API key." }, "/tmp");
    expect(result.completionSignal?.status).toBe("blocked");
  });

  it("defaults to done for unknown status", () => {
    const result = executeTool("complete_task", { status: "other", comment: "x" }, "/tmp");
    expect(result.completionSignal?.status).toBe("done");
  });

  it("uses default comment when missing", () => {
    const result = executeTool("complete_task", { status: "done" }, "/tmp");
    expect(result.completionSignal?.comment).toBe("(no comment)");
  });
});

// ---------------------------------------------------------------------------
// executeTool — unknown tool
// ---------------------------------------------------------------------------

describe("executeTool unknown", () => {
  it("returns error for unknown tool", () => {
    const result = executeTool("nonexistent_tool", {}, "/tmp");
    expect(result.isError).toBe(true);
    expect(result.output).toContain("Unknown tool");
  });
});

// ---------------------------------------------------------------------------
// testEnvironment
// ---------------------------------------------------------------------------

describe("testEnvironment", () => {
  it("fails when apiKey is missing", async () => {
    const result = await testEnvironment({
      companyId: "test",
      adapterType: "minimax_api",
      config: { cwd: process.cwd() },
    });
    expect(result.status).toBe("fail");
    expect(result.checks.some(c => c.code === "apikey_missing")).toBe(true);
  });

  it("fails when cwd does not exist", async () => {
    const result = await testEnvironment({
      companyId: "test",
      adapterType: "minimax_api",
      config: { apiKey: "fake-key", cwd: "/absolutely/nonexistent/path" },
    });
    expect(result.status).toBe("fail");
    expect(result.checks.some(c => c.code === "cwd_missing")).toBe(true);
  });

  it("warns when maxToolCalls is at the hard limit", async () => {
    const result = await testEnvironment({
      companyId: "test",
      adapterType: "minimax_api",
      config: { apiKey: "fake-key", cwd: process.cwd(), maxToolCalls: 15 },
    });
    expect(result.checks.some(c => c.code === "tool_call_limit_max")).toBe(true);
  });

  it("includes testedAt timestamp", async () => {
    const result = await testEnvironment({
      companyId: "test",
      adapterType: "minimax_api",
      config: { cwd: process.cwd() },
    });
    expect(result.testedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
