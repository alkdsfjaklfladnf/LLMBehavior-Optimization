import fs from 'fs';
import path from 'path';
import { parseSkillFile } from './parser';

export interface PruneOptions {
  agentsDir: string;  // e.g., "agents/"
  maxAgeDays: number; // default: 7
  dryRun: boolean;    // if true, log but do not delete
}

export interface PruneResult {
  pruned: string[];   // paths of deleted skill files
  kept: string[];     // paths of surviving skill files
}

export async function pruneStaleSkills(opts: PruneOptions): Promise<PruneResult> {
  const { agentsDir, maxAgeDays, dryRun } = opts;
  const pruned: string[] = [];
  const kept: string[] = [];

  // Check if agentsDir exists
  if (!fs.existsSync(agentsDir)) {
    return { pruned, kept };
  }

  // Scan agents/*/skills/ directories
  const agents = fs.readdirSync(agentsDir);

  const now = new Date();
  const maxAgeMs = maxAgeDays * 24 * 60 * 60 * 1000;

  for (const agent of agents) {
    const skillsPath = path.join(agentsDir, agent, 'skills');

    // Skip if skills directory doesn't exist
    if (!fs.existsSync(skillsPath)) {
      continue;
    }

    // Read all .md files
    const skillFiles = fs.readdirSync(skillsPath).filter(f => f.endsWith('.md'));

    for (const skillFile of skillFiles) {
      const filePath = path.join(skillsPath, skillFile);

      try {
        const { metadata } = parseSkillFile(filePath);
        const lastUsedDate = new Date(metadata.lastUsed);
        const ageMs = now.getTime() - lastUsedDate.getTime();

        if (ageMs > maxAgeMs) {
          // Stale skill
          if (!dryRun) {
            fs.unlinkSync(filePath);
          }
          pruned.push(filePath);
        } else {
          // Fresh skill
          kept.push(filePath);
        }
      } catch (error) {
        // If parsing fails, keep the file to be safe
        kept.push(filePath);
      }
    }
  }

  return { pruned, kept };
}
