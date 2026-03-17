import fs from 'fs';
import path from 'path';
import { SkillMetadata } from './types';

export function parseSkillFile(filePath: string): {
  metadata: SkillMetadata;
  content: string;
} {
  // Check if file exists
  if (!fs.existsSync(filePath)) {
    throw new Error(`Skill file not found: ${filePath}`);
  }

  // Read the file
  const fileContent = fs.readFileSync(filePath, 'utf-8');

  // Parse YAML frontmatter using regex
  // Format: ---\n<yaml>\n---\n<content>
  const frontmatterRegex = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;
  const match = fileContent.match(frontmatterRegex);

  if (!match) {
    throw new Error(`Skill file missing frontmatter: ${filePath}`);
  }

  const [, frontmatterStr, content] = match;

  // Parse YAML frontmatter
  const metadata: Partial<SkillMetadata> = {};

  // Parse each line of the frontmatter
  const lines = frontmatterStr.split('\n');
  for (const line of lines) {
    const colonIndex = line.indexOf(':');
    if (colonIndex === -1) continue;

    const key = line.substring(0, colonIndex).trim();
    const value = line.substring(colonIndex + 1).trim();

    // Remove quotes if present
    const cleanValue = value.replace(/^["']|["']$/g, '');

    switch (key) {
      case 'name':
        metadata.name = cleanValue;
        break;
      case 'trigger':
        metadata.trigger = cleanValue;
        break;
      case 'created':
        metadata.created = cleanValue;
        break;
      case 'lastUsed':
        metadata.lastUsed = cleanValue;
        break;
      case 'usageCount':
        metadata.usageCount = parseInt(cleanValue, 10);
        break;
    }
  }

  // Validate required fields
  const requiredFields = ['name', 'trigger', 'created', 'lastUsed', 'usageCount'];
  for (const field of requiredFields) {
    if (!(field in metadata) || metadata[field as keyof SkillMetadata] === undefined) {
      throw new Error(
        `Skill file missing required field "${field}": ${filePath}`
      );
    }
  }

  return {
    metadata: metadata as SkillMetadata,
    content,
  };
}
