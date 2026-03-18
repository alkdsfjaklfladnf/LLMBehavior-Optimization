import fs from 'fs';
import path from 'path';
import { extractSkills } from '../../src/skills/extractor';

// Mock global fetch
const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

function mockOpenRouterResponse(text: string) {
  return {
    ok: true,
    json: async () => ({
      choices: [{ message: { content: text } }],
    }),
  };
}

describe('extractSkills', () => {
  const testTranscriptDir = path.join(__dirname, 'tmp-extractor');
  const testAgentSkillsDir = path.join(process.cwd(), 'agents', 'test-agent-extractor', 'skills');

  beforeAll(() => {
    process.env.OPENROUTER_API_KEY = 'test-key';
  });

  beforeEach(() => {
    mockFetch.mockReset();
    // Clean up transcript dir
    if (fs.existsSync(testTranscriptDir)) {
      fs.readdirSync(testTranscriptDir).forEach(f => fs.unlinkSync(path.join(testTranscriptDir, f)));
    } else {
      fs.mkdirSync(testTranscriptDir, { recursive: true });
    }
    // Clean up agent skills dir
    if (fs.existsSync(testAgentSkillsDir)) {
      fs.readdirSync(testAgentSkillsDir).forEach(f => fs.unlinkSync(path.join(testAgentSkillsDir, f)));
      fs.rmdirSync(testAgentSkillsDir);
    }
  });

  afterAll(() => {
    if (fs.existsSync(testTranscriptDir)) {
      fs.readdirSync(testTranscriptDir).forEach(f => fs.unlinkSync(path.join(testTranscriptDir, f)));
      fs.rmdirSync(testTranscriptDir);
    }
    if (fs.existsSync(testAgentSkillsDir)) {
      fs.readdirSync(testAgentSkillsDir).forEach(f => fs.unlinkSync(path.join(testAgentSkillsDir, f)));
      fs.rmdirSync(testAgentSkillsDir);
    }
    const agentDir = path.dirname(testAgentSkillsDir);
    if (fs.existsSync(agentDir) && fs.readdirSync(agentDir).length === 0) {
      fs.rmdirSync(agentDir);
    }
  });

  function writeTranscript(filePath: string, messages: Array<Record<string, unknown>>): void {
    fs.writeFileSync(filePath, messages.map(m => JSON.stringify(m)).join('\n'), 'utf-8');
  }

  function sampleMessages(): Array<Record<string, unknown>> {
    return [
      { type: 'user', content: 'help me debug this' },
      { type: 'assistant', content: 'Let me look at the code' },
      { type: 'tool_use', name: 'Read', input: { file_path: 'src/foo.ts' } },
      { type: 'tool_result', content: 'file content...' },
    ];
  }

  test('NO_NEW_SKILLS response returns empty arrays', async () => {
    const transcriptPath = path.join(testTranscriptDir, 'transcript.jsonl');
    writeTranscript(transcriptPath, sampleMessages());

    mockFetch.mockResolvedValueOnce(mockOpenRouterResponse('NO_NEW_SKILLS'));

    const result = await extractSkills({ agentName: 'test-agent-extractor', transcriptPath });

    expect(result).toEqual({ extracted: [], skipped: [] });
  });

  test('one skill returned writes file and returns extracted name', async () => {
    const transcriptPath = path.join(testTranscriptDir, 'transcript.jsonl');
    writeTranscript(transcriptPath, sampleMessages());

    const skillResponse = `===SKILL===
name: debug-with-read-tool
trigger: When debugging a file error, use the Read tool first before guessing
---
## Steps
1. Use Read tool to inspect the file
2. Identify the error source
## Caveats
- Always check file existence first
===END===`;

    mockFetch.mockResolvedValueOnce(mockOpenRouterResponse(skillResponse));

    const result = await extractSkills({ agentName: 'test-agent-extractor', transcriptPath });

    expect(result.extracted).toEqual(['debug-with-read-tool']);
    expect(result.skipped).toEqual([]);

    // Verify the file was written
    const skillPath = path.join(testAgentSkillsDir, 'debug-with-read-tool.md');
    expect(fs.existsSync(skillPath)).toBe(true);

    const content = fs.readFileSync(skillPath, 'utf-8');
    expect(content).toContain('name: debug-with-read-tool');
    expect(content).toContain('trigger: "When debugging a file error');
    expect(content).toContain('usageCount: 0');
    expect(content).toContain('## Steps');
  });

  test('skill already exists is skipped', async () => {
    const transcriptPath = path.join(testTranscriptDir, 'transcript.jsonl');
    writeTranscript(transcriptPath, sampleMessages());

    // Pre-create the skills directory and an existing skill file
    fs.mkdirSync(testAgentSkillsDir, { recursive: true });
    const existingSkillContent = `---
name: existing-skill
trigger: "When something already known happens"
created: 2026-03-01
lastUsed: 2026-03-01
usageCount: 3
---

## Steps
1. Do the thing
`;
    fs.writeFileSync(path.join(testAgentSkillsDir, 'existing-skill.md'), existingSkillContent, 'utf-8');

    const skillResponse = `===SKILL===
name: existing-skill
trigger: When something already known happens
---
## Steps
1. Do the thing
## Caveats
- Already exists
===END===`;

    mockFetch.mockResolvedValueOnce(mockOpenRouterResponse(skillResponse));

    const result = await extractSkills({ agentName: 'test-agent-extractor', transcriptPath });

    expect(result.extracted).toEqual([]);
    expect(result.skipped).toEqual(['existing-skill']);
  });

  test('malformed skill block is skipped gracefully', async () => {
    const transcriptPath = path.join(testTranscriptDir, 'transcript.jsonl');
    writeTranscript(transcriptPath, sampleMessages());

    // One malformed block (no --- separator) and one valid block
    const skillResponse = `===SKILL===
name: bad-skill
trigger: missing separator here
NO_SEPARATOR_PRESENT
some content
===END===
===SKILL===
name: good-skill
trigger: When something good happens
---
## Steps
1. Good step
## Caveats
- None
===END===`;

    mockFetch.mockResolvedValueOnce(mockOpenRouterResponse(skillResponse));

    const result = await extractSkills({ agentName: 'test-agent-extractor', transcriptPath });

    // Only the valid skill should be extracted
    expect(result.extracted).toEqual(['good-skill']);
    expect(result.skipped).toEqual([]);
  });

  test('transcript not found returns empty result', async () => {
    const result = await extractSkills({
      agentName: 'test-agent-extractor',
      transcriptPath: '/nonexistent/path/transcript.jsonl',
    });

    expect(result).toEqual({ extracted: [], skipped: [] });
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
