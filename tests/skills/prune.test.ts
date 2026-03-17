import fs from 'fs';
import path from 'path';
import { pruneStaleSkills } from '../../src/skills/prune';

const testDir = path.join(__dirname, 'tmp-prune');

function getDateString(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date.toISOString().split('T')[0];
}

function createSkillFile(
  filePath: string,
  name: string,
  lastUsed: string,
  usageCount: number = 0
): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const content = `---
name: ${name}
trigger: Test trigger
created: 2026-03-01
lastUsed: ${lastUsed}
usageCount: ${usageCount}
---

Test skill content
`;
  fs.writeFileSync(filePath, content, 'utf-8');
}

beforeAll(() => {
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }
});

afterEach(() => {
  // Clean up test files after each test
  if (fs.existsSync(testDir)) {
    const removeDir = (dir: string) => {
      if (fs.existsSync(dir)) {
        const files = fs.readdirSync(dir);
        for (const file of files) {
          const filePath = path.join(dir, file);
          if (fs.statSync(filePath).isDirectory()) {
            removeDir(filePath);
          } else {
            fs.unlinkSync(filePath);
          }
        }
        fs.rmdirSync(dir);
      }
    };
    removeDir(testDir);
  }
});

describe('pruneStaleSkills', () => {
  test('should return empty arrays when no skills exist', async () => {
    const result = await pruneStaleSkills({
      agentsDir: testDir,
      maxAgeDays: 7,
      dryRun: false,
    });

    expect(result).toEqual({ pruned: [], kept: [] });
  });

  test('should keep all fresh skills (lastUsed today)', async () => {
    const agentDir = path.join(testDir, 'agent1', 'skills');
    const today = getDateString(0);

    createSkillFile(path.join(agentDir, 'skill1.md'), 'skill1', today);
    createSkillFile(path.join(agentDir, 'skill2.md'), 'skill2', today);

    const result = await pruneStaleSkills({
      agentsDir: testDir,
      maxAgeDays: 7,
      dryRun: false,
    });

    expect(result.pruned).toEqual([]);
    expect(result.kept.length).toBe(2);
  });

  test('should prune all stale skills (lastUsed 8 days ago)', async () => {
    const agentDir = path.join(testDir, 'agent1', 'skills');
    const staleDate = getDateString(8);

    createSkillFile(path.join(agentDir, 'skill1.md'), 'skill1', staleDate);
    createSkillFile(path.join(agentDir, 'skill2.md'), 'skill2', staleDate);

    const result = await pruneStaleSkills({
      agentsDir: testDir,
      maxAgeDays: 7,
      dryRun: false,
    });

    expect(result.kept).toEqual([]);
    expect(result.pruned.length).toBe(2);

    // Verify files are actually deleted
    expect(fs.existsSync(path.join(agentDir, 'skill1.md'))).toBe(false);
    expect(fs.existsSync(path.join(agentDir, 'skill2.md'))).toBe(false);
  });

  test('should correctly split mixed skills (fresh and stale)', async () => {
    const agentDir = path.join(testDir, 'agent1', 'skills');
    const today = getDateString(0);
    const staleDate = getDateString(8);

    createSkillFile(path.join(agentDir, 'fresh1.md'), 'fresh1', today);
    createSkillFile(path.join(agentDir, 'fresh2.md'), 'fresh2', today);
    createSkillFile(path.join(agentDir, 'stale1.md'), 'stale1', staleDate);
    createSkillFile(path.join(agentDir, 'stale2.md'), 'stale2', staleDate);

    const result = await pruneStaleSkills({
      agentsDir: testDir,
      maxAgeDays: 7,
      dryRun: false,
    });

    expect(result.pruned.length).toBe(2);
    expect(result.kept.length).toBe(2);

    // Verify stale files are deleted and fresh files remain
    expect(fs.existsSync(path.join(agentDir, 'fresh1.md'))).toBe(true);
    expect(fs.existsSync(path.join(agentDir, 'fresh2.md'))).toBe(true);
    expect(fs.existsSync(path.join(agentDir, 'stale1.md'))).toBe(false);
    expect(fs.existsSync(path.join(agentDir, 'stale2.md'))).toBe(false);
  });

  test('should not delete files when dry-run is true', async () => {
    const agentDir = path.join(testDir, 'agent1', 'skills');
    const staleDate = getDateString(8);

    createSkillFile(path.join(agentDir, 'skill1.md'), 'skill1', staleDate);
    createSkillFile(path.join(agentDir, 'skill2.md'), 'skill2', staleDate);

    const result = await pruneStaleSkills({
      agentsDir: testDir,
      maxAgeDays: 7,
      dryRun: true,
    });

    expect(result.pruned.length).toBe(2);
    expect(result.kept.length).toBe(0);

    // Verify files still exist after dry run
    expect(fs.existsSync(path.join(agentDir, 'skill1.md'))).toBe(true);
    expect(fs.existsSync(path.join(agentDir, 'skill2.md'))).toBe(true);
  });

  test('should ignore non-markdown files in skills directory', async () => {
    const agentDir = path.join(testDir, 'agent1', 'skills');
    const today = getDateString(0);

    createSkillFile(path.join(agentDir, 'skill1.md'), 'skill1', today);

    // Create a non-markdown file (should be ignored)
    if (!fs.existsSync(agentDir)) {
      fs.mkdirSync(agentDir, { recursive: true });
    }
    fs.writeFileSync(path.join(agentDir, 'other.txt'), 'not a skill', 'utf-8');

    const result = await pruneStaleSkills({
      agentsDir: testDir,
      maxAgeDays: 7,
      dryRun: false,
    });

    expect(result.kept.length).toBe(1);
    expect(result.pruned.length).toBe(0);
  });

  test('should handle multiple agent directories', async () => {
    const agent1Dir = path.join(testDir, 'agent1', 'skills');
    const agent2Dir = path.join(testDir, 'agent2', 'skills');
    const today = getDateString(0);
    const staleDate = getDateString(8);

    createSkillFile(path.join(agent1Dir, 'fresh.md'), 'fresh', today);
    createSkillFile(path.join(agent2Dir, 'stale.md'), 'stale', staleDate);

    const result = await pruneStaleSkills({
      agentsDir: testDir,
      maxAgeDays: 7,
      dryRun: false,
    });

    expect(result.pruned.length).toBe(1);
    expect(result.kept.length).toBe(1);

    // Verify correct files are kept/pruned
    expect(fs.existsSync(path.join(agent1Dir, 'fresh.md'))).toBe(true);
    expect(fs.existsSync(path.join(agent2Dir, 'stale.md'))).toBe(false);
  });

  test('should skip agents without skills directory', async () => {
    const agent1Dir = path.join(testDir, 'agent1', 'skills');
    const today = getDateString(0);

    // Create skill in agent1
    createSkillFile(path.join(agent1Dir, 'skill1.md'), 'skill1', today);

    // Create agent2 directory but no skills subdirectory
    fs.mkdirSync(path.join(testDir, 'agent2'), { recursive: true });

    const result = await pruneStaleSkills({
      agentsDir: testDir,
      maxAgeDays: 7,
      dryRun: false,
    });

    expect(result.kept.length).toBe(1);
    expect(result.pruned.length).toBe(0);
  });
});
