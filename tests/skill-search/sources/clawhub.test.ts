import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import https from "https";
import { fetchClawHubSkillContent } from "../../../src/skill-search/sources/clawhub";

jest.mock("https");

const mockGet = https.get as jest.MockedFunction<typeof https.get>;

/**
 * Builds a minimal ZIP buffer (stored/method-0 entries only) for testing.
 * Only includes local file headers — no central directory — which is sufficient
 * since extractFileFromZip only scans local headers.
 */
function buildTestZip(files: Record<string, string>): Buffer {
  const parts: Buffer[] = [];

  for (const [name, content] of Object.entries(files)) {
    const nameBuffer = Buffer.from(name, "utf8");
    const dataBuffer = Buffer.from(content, "utf8");

    const header = Buffer.allocUnsafe(30);
    header.writeUInt32LE(0x04034b50, 0); // local file header signature
    header.writeUInt16LE(20, 4);         // version needed to extract
    header.writeUInt16LE(0, 6);          // general purpose bit flag
    header.writeUInt16LE(0, 8);          // compression method: stored
    header.writeUInt32LE(0, 10);         // last mod file time + date
    header.writeUInt32LE(0, 14);         // CRC-32
    header.writeUInt32LE(dataBuffer.length, 18); // compressed size
    header.writeUInt32LE(dataBuffer.length, 22); // uncompressed size
    header.writeUInt16LE(nameBuffer.length, 26); // file name length
    header.writeUInt16LE(0, 28);         // extra field length

    parts.push(header, nameBuffer, dataBuffer);
  }

  return Buffer.concat(parts);
}

type MockRes = {
  statusCode: number;
  headers: Record<string, string>;
  resume: jest.Mock;
  on: jest.Mock;
};

/**
 * Sets up mockGet to respond with the given status code and body buffer.
 */
function setupMockHttps(statusCode: number, body: Buffer): void {
  mockGet.mockImplementation((_opts: unknown, callback: unknown) => {
    const cb = callback as (res: unknown) => void;
    const mockRes: MockRes = {
      statusCode,
      headers: {},
      resume: jest.fn(),
      on: jest.fn(),
    };
    mockRes.on.mockImplementation((event: unknown, handler: unknown): MockRes => {
      const fn = handler as (...args: unknown[]) => void;
      if (event === "data") fn(body);
      if (event === "end") fn();
      return mockRes;
    });
    cb(mockRes);
    return { on: jest.fn() } as unknown as ReturnType<typeof https.get>;
  });
}

type MockReq = { on: jest.Mock };

/**
 * Sets up mockGet to simulate a network-level error.
 */
function setupMockHttpsError(message: string): void {
  mockGet.mockImplementation((_opts: unknown, _callback: unknown) => {
    const mockReq: MockReq = { on: jest.fn() };
    mockReq.on.mockImplementation((event: unknown, handler: unknown): MockReq => {
      const fn = handler as (...args: unknown[]) => void;
      if (event === "error") process.nextTick(() => fn(new Error(message)));
      return mockReq;
    });
    return mockReq as unknown as ReturnType<typeof https.get>;
  });
}

describe("fetchClawHubSkillContent", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("fetches and extracts SKILL.md from the ClawHub download bundle", async () => {
    const skillContent =
      "# Commit Helper\n\nA conventional commit helper skill.\n";
    const zipBuffer = buildTestZip({ "SKILL.md": skillContent });
    setupMockHttps(200, zipBuffer);

    const result = await fetchClawHubSkillContent(
      "commit-helper",
      "https://clawhub.ai/skills/commit-helper"
    );

    expect(result).toBe(skillContent);
  });

  it("constructs the download URL using the slug from clawhubUrl", async () => {
    const zipBuffer = buildTestZip({ "SKILL.md": "# My Skill" });
    setupMockHttps(200, zipBuffer);

    await fetchClawHubSkillContent(
      "some-name",
      "https://clawhub.ai/skills/my-custom-slug"
    );

    expect(mockGet).toHaveBeenCalledWith(
      expect.objectContaining({
        hostname: "clawhub.ai",
        path: expect.stringContaining("my-custom-slug"),
      }),
      expect.any(Function)
    );
  });

  it("returns empty string and does not throw on HTTP 404", async () => {
    setupMockHttps(404, Buffer.alloc(0));

    const result = await fetchClawHubSkillContent(
      "unknown-skill",
      "https://clawhub.ai/skills/unknown-skill"
    );

    expect(result).toBe("");
  });

  it("returns empty string and does not throw on network error", async () => {
    setupMockHttpsError("ECONNREFUSED");

    const result = await fetchClawHubSkillContent(
      "bad-skill",
      "https://clawhub.ai/skills/bad-skill"
    );

    expect(result).toBe("");
  });

  it("returns empty string when SKILL.md is absent from the zip bundle", async () => {
    // Bundle has other files but no SKILL.md
    const zipBuffer = buildTestZip({ "README.md": "# Some readme" });
    setupMockHttps(200, zipBuffer);

    const result = await fetchClawHubSkillContent(
      "skill-no-skillmd",
      "https://clawhub.ai/skills/skill-no-skillmd"
    );

    expect(result).toBe("");
  });

  it("uses skillName as fallback slug when clawhubUrl has no path segments", async () => {
    const zipBuffer = buildTestZip({ "SKILL.md": "# Fallback" });
    setupMockHttps(200, zipBuffer);

    await fetchClawHubSkillContent("my-skill-name", "not-a-valid-url");

    // Should still call get with fallback slug derived from skillName
    expect(mockGet).toHaveBeenCalledWith(
      expect.objectContaining({
        path: expect.stringContaining("my-skill-name"),
      }),
      expect.any(Function)
    );
  });

  it("also extracts SKILL.md when the zip contains multiple files", async () => {
    const skillContent = "# Multi-file skill content";
    const zipBuffer = buildTestZip({
      "scripts/setup.sh": "#!/bin/bash\necho hello",
      "SKILL.md": skillContent,
      "tips.md": "Some tips",
    });
    setupMockHttps(200, zipBuffer);

    const result = await fetchClawHubSkillContent(
      "multi-file",
      "https://clawhub.ai/skills/multi-file"
    );

    expect(result).toBe(skillContent);
  });
});
