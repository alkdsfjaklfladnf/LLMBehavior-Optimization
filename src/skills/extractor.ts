import fs from 'fs';
import path from 'path';

export interface ExtractSkillsOptions {
  agentName: string;
  transcriptPath: string;
}

export interface ExtractSkillsResult {
  extracted: string[];  // names of newly written skills
  skipped: string[];    // names already existing
}

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const EXTRACTION_MODEL = 'mistralai/mistral-small-3.1-24b-instruct:free';

const EXTRACTION_PROMPT = `You review AI agent session transcripts to extract reusable problem-solving patterns.

Agent: {agentName}
Existing skills (do NOT duplicate): {existingSkillNames}

Review this transcript. Did the agent solve a novel problem — something non-obvious, reusable, and not already in the existing skills list?

If yes, output ONE skill per pattern in this exact format (multiple skills allowed):
===SKILL===
name: kebab-case-name
trigger: when to apply this (one line)
---
## Steps
1. ...
## Caveats
- ...
===END===

If no novel patterns, output exactly: NO_NEW_SKILLS`;

interface ParsedSkill {
  name: string;
  trigger: string;
  content: string;
}

interface OpenRouterResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
}

async function callOpenRouter(prompt: string, transcript: string): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('[extractor] OPENROUTER_API_KEY not set — skill extraction requires an OpenRouter API key');
  }

  const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://swhoraclix.com',
      'X-Title': 'SW Horaclix Skill Extractor',
    },
    body: JSON.stringify({
      model: EXTRACTION_MODEL,
      max_tokens: 4096,
      messages: [
        { role: 'user', content: `${prompt}\n\n<transcript>\n${transcript}\n</transcript>` },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`[extractor] OpenRouter API error: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as OpenRouterResponse;

  if (data.error) {
    throw new Error(`[extractor] OpenRouter error: ${data.error.message}`);
  }

  const text = data.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error('[extractor] Empty response from OpenRouter');
  }

  return text.trim();
}

function parseSkillBlocks(response: string): ParsedSkill[] {
  const skills: ParsedSkill[] = [];
  const blockRegex = /===SKILL===\n([\s\S]*?)===END===/g;
  let match;

  while ((match = blockRegex.exec(response)) !== null) {
    const block = match[1];

    const headerSepIndex = block.indexOf('\n---\n');
    if (headerSepIndex === -1) {
      console.warn('[extractor] Malformed skill block: missing --- separator, skipping');
      continue;
    }

    const header = block.substring(0, headerSepIndex);
    const content = block.substring(headerSepIndex + 5).trim();

    const nameMatch = header.match(/^name:\s*(.+)$/m);
    const triggerMatch = header.match(/^trigger:\s*(.+)$/m);

    if (!nameMatch || !triggerMatch) {
      console.warn('[extractor] Malformed skill block: missing name or trigger, skipping');
      continue;
    }

    skills.push({
      name: nameMatch[1].trim(),
      trigger: triggerMatch[1].trim(),
      content,
    });
  }

  return skills;
}

function getExistingSkillNames(skillsDir: string): string[] {
  if (!fs.existsSync(skillsDir)) {
    return [];
  }

  const files = fs.readdirSync(skillsDir).filter(f => f.endsWith('.md'));
  const names: string[] = [];

  for (const file of files) {
    const filePath = path.join(skillsDir, file);
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const nameMatch = content.match(/^name:\s*(.+)$/m);
      if (nameMatch) {
        names.push(nameMatch[1].trim().replace(/^["']|["']$/g, ''));
      }
    } catch {
      // Skip unreadable files
    }
  }

  return names;
}

function buildTranscriptText(transcriptPath: string): string {
  const content = fs.readFileSync(transcriptPath, 'utf-8');
  const lines = content.trim().split('\n').filter(Boolean);

  const relevantTypes = new Set(['assistant', 'tool_use', 'tool_result']);
  const messages: string[] = [];

  for (const line of lines) {
    try {
      const entry = JSON.parse(line);
      if (entry.type && relevantTypes.has(entry.type)) {
        messages.push(line);
      }
    } catch {
      // Skip malformed lines
    }
  }

  return messages.slice(-100).join('\n');
}

export async function extractSkills(opts: ExtractSkillsOptions): Promise<ExtractSkillsResult> {
  const { agentName, transcriptPath } = opts;

  if (!fs.existsSync(transcriptPath)) {
    console.warn(`[extractor] Transcript not found: ${transcriptPath}`);
    return { extracted: [], skipped: [] };
  }

  const skillsDir = path.join('agents', agentName, 'skills');

  if (!fs.existsSync(skillsDir)) {
    fs.mkdirSync(skillsDir, { recursive: true });
  }

  const existingNames = getExistingSkillNames(skillsDir);
  const transcriptText = buildTranscriptText(transcriptPath);

  const prompt = EXTRACTION_PROMPT
    .replace('{agentName}', agentName)
    .replace('{existingSkillNames}', existingNames.length > 0 ? existingNames.join(', ') : '(none)');

  const responseText = await callOpenRouter(prompt, transcriptText);

  if (responseText === 'NO_NEW_SKILLS') {
    return { extracted: [], skipped: [] };
  }

  const skills = parseSkillBlocks(responseText);
  const extracted: string[] = [];
  const skipped: string[] = [];
  const today = new Date().toISOString().split('T')[0];

  for (const skill of skills) {
    if (existingNames.includes(skill.name)) {
      skipped.push(skill.name);
      continue;
    }

    const skillContent = `---\nname: ${skill.name}\ntrigger: "${skill.trigger}"\ncreated: ${today}\nlastUsed: ${today}\nusageCount: 0\n---\n\n${skill.content}\n`;
    const skillPath = path.join(skillsDir, `${skill.name}.md`);
    fs.writeFileSync(skillPath, skillContent, 'utf-8');
    extracted.push(skill.name);
    existingNames.push(skill.name); // prevent duplicates within a single run
  }

  return { extracted, skipped };
}
