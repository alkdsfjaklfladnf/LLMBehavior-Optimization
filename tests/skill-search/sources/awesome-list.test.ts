import { describe, it, expect } from "@jest/globals";
import { parseMarkdownSkills } from "../../../src/skill-search/sources/awesome-list";

describe("parseMarkdownSkills", () => {
  it("should parse markdown with skill entries", () => {
    const markdown = `# Awesome Skills

- [Commit Helper](https://clawhub.ai/skills/commit-helper) - Writes conventional commits
- [Code Formatter](https://clawhub.ai/skills/code-formatter) - Formats code
- [Test Generator](https://clawhub.ai/skills/test-generator) - Generates tests
`;

    const result = parseMarkdownSkills(markdown, "automation");
    expect(result).toHaveLength(3);

    const commitHelper = result[0];
    expect(commitHelper.id).toBe("awesome_commit-helper");
    expect(commitHelper.source).toBe("awesome");
    expect(commitHelper.name).toBe("Commit Helper");
    expect(commitHelper.url).toBe("https://clawhub.ai/skills/commit-helper");
    expect(commitHelper.description).toBe("Writes conventional commits");
    expect(commitHelper.category).toBe("automation");
    expect(commitHelper.semanticSummary).toBe("");
    expect(commitHelper.capabilities).toEqual([]);
    expect(commitHelper.securityFlags).toEqual([]);
    expect(commitHelper.swhRelevance).toBe(0);
    expect(commitHelper.scannedAt).toBe("");
    expect(commitHelper.fetchedAt).toBeTruthy(); // Should be ISO timestamp
  });

  it("should handle markdown without description", () => {
    const markdown = `- [Simple Skill](https://example.com/skill)`;

    const result = parseMarkdownSkills(markdown, "tools");
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Simple Skill");
    expect(result[0].description).toBe("");
    expect(result[0].category).toBe("tools");
  });

  it("should skip lines that don't match the pattern", () => {
    const markdown = `# Header

- [Valid Skill](https://example.com) - Description

This is not a skill line

Some other text
`;

    const result = parseMarkdownSkills(markdown, "category");
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Valid Skill");
  });

  it("should generate proper IDs from skill names", () => {
    const markdown = `- [Python Agent v2.0](https://example.com/python-agent-v2) - A Python agent
- [C++ Compiler-Helper](https://example.com/cpp) - C++ helper
- [API-REST v3.5](https://example.com/api-rest) - REST API
`;

    const result = parseMarkdownSkills(markdown, "tools");
    expect(result[0].id).toBe("awesome_python-agent-v2-0");
    expect(result[1].id).toBe("awesome_c-compiler-helper"); // C++ -> c- + - -> c--Helper, cleaned to c-compiler-helper
    expect(result[2].id).toBe("awesome_api-rest-v3-5");
  });

  it("should handle URLs with query parameters", () => {
    const markdown = `- [Skill](https://example.com/skill?param=value&other=123) - Description`;

    const result = parseMarkdownSkills(markdown, "category");
    expect(result).toHaveLength(1);
    expect(result[0].url).toBe("https://example.com/skill?param=value&other=123");
  });

  it("should handle multiple description separators", () => {
    const markdown = `- [Skill Name](https://example.com) - Description with - multiple - dashes`;

    const result = parseMarkdownSkills(markdown, "category");
    expect(result).toHaveLength(1);
    expect(result[0].description).toBe("Description with - multiple - dashes");
  });
});
