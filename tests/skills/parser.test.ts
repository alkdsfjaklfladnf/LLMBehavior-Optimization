import fs from 'fs';
import path from 'path';
import { parseSkillFile } from '../../src/skills/parser';

// Create temporary test directory
const testDir = path.join(__dirname, 'tmp');

beforeAll(() => {
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }
});

afterAll(() => {
  // Clean up test files
  if (fs.existsSync(testDir)) {
    const files = fs.readdirSync(testDir);
    for (const file of files) {
      fs.unlinkSync(path.join(testDir, file));
    }
    fs.rmdirSync(testDir);
  }
});

describe('parseSkillFile', () => {
  test('should parse a valid skill file correctly', () => {
    const skillContent = `---
name: test-skill
trigger: When testing the parser
created: 2026-03-17
lastUsed: 2026-03-17
usageCount: 3
---

## Steps
1. First step
2. Second step

## Caveats
- Edge case 1
`;

    const filePath = path.join(testDir, 'valid-skill.md');
    fs.writeFileSync(filePath, skillContent, 'utf-8');

    const result = parseSkillFile(filePath);

    expect(result.metadata).toEqual({
      name: 'test-skill',
      trigger: 'When testing the parser',
      created: '2026-03-17',
      lastUsed: '2026-03-17',
      usageCount: 3,
    });
    expect(result.content).toContain('## Steps');
    expect(result.content).toContain('## Caveats');
  });

  test('should throw error for missing file', () => {
    const filePath = path.join(testDir, 'nonexistent.md');

    expect(() => parseSkillFile(filePath)).toThrow(
      `Skill file not found: ${filePath}`
    );
  });

  test('should throw error for missing name field', () => {
    const skillContent = `---
trigger: When testing
created: 2026-03-17
lastUsed: 2026-03-17
usageCount: 0
---

Content here
`;

    const filePath = path.join(testDir, 'missing-name.md');
    fs.writeFileSync(filePath, skillContent, 'utf-8');

    expect(() => parseSkillFile(filePath)).toThrow(
      'Skill file missing required field "name"'
    );
  });

  test('should throw error for missing trigger field', () => {
    const skillContent = `---
name: test-skill
created: 2026-03-17
lastUsed: 2026-03-17
usageCount: 0
---

Content here
`;

    const filePath = path.join(testDir, 'missing-trigger.md');
    fs.writeFileSync(filePath, skillContent, 'utf-8');

    expect(() => parseSkillFile(filePath)).toThrow(
      'Skill file missing required field "trigger"'
    );
  });

  test('should throw error for file with no frontmatter', () => {
    const skillContent = `Just some markdown content without frontmatter`;

    const filePath = path.join(testDir, 'no-frontmatter.md');
    fs.writeFileSync(filePath, skillContent, 'utf-8');

    expect(() => parseSkillFile(filePath)).toThrow(
      'Skill file missing frontmatter'
    );
  });

  test('should parse skill with quoted values', () => {
    const skillContent = `---
name: "quoted-skill"
trigger: "When something happens"
created: "2026-03-17"
lastUsed: "2026-03-16"
usageCount: 5
---

Content here
`;

    const filePath = path.join(testDir, 'quoted-skill.md');
    fs.writeFileSync(filePath, skillContent, 'utf-8');

    const result = parseSkillFile(filePath);

    expect(result.metadata.name).toBe('quoted-skill');
    expect(result.metadata.trigger).toBe('When something happens');
    expect(result.metadata.usageCount).toBe(5);
  });

  test('should throw error for missing created field', () => {
    const skillContent = `---
name: test-skill
trigger: When testing
lastUsed: 2026-03-17
usageCount: 0
---

Content here
`;

    const filePath = path.join(testDir, 'missing-created.md');
    fs.writeFileSync(filePath, skillContent, 'utf-8');

    expect(() => parseSkillFile(filePath)).toThrow(
      'Skill file missing required field "created"'
    );
  });

  test('should throw error for missing lastUsed field', () => {
    const skillContent = `---
name: test-skill
trigger: When testing
created: 2026-03-17
usageCount: 0
---

Content here
`;

    const filePath = path.join(testDir, 'missing-lastUsed.md');
    fs.writeFileSync(filePath, skillContent, 'utf-8');

    expect(() => parseSkillFile(filePath)).toThrow(
      'Skill file missing required field "lastUsed"'
    );
  });

  test('should throw error for missing usageCount field', () => {
    const skillContent = `---
name: test-skill
trigger: When testing
created: 2026-03-17
lastUsed: 2026-03-17
---

Content here
`;

    const filePath = path.join(testDir, 'missing-usageCount.md');
    fs.writeFileSync(filePath, skillContent, 'utf-8');

    expect(() => parseSkillFile(filePath)).toThrow(
      'Skill file missing required field "usageCount"'
    );
  });
});
