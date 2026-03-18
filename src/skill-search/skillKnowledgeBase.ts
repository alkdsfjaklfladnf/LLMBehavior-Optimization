import fs from "fs";
import path from "path";
import { SkillKnowledgeBase, SkillEntry } from "./types";
import { SKILL_KB_PATH, MAX_SKILL_ITEMS } from "./config";

export class SkillKnowledgeBaseStore {
  private kbPath: string;

  constructor(kbPath = SKILL_KB_PATH) {
    this.kbPath = kbPath;
  }

  load(): SkillKnowledgeBase {
    if (!fs.existsSync(this.kbPath)) {
      return { lastUpdated: new Date().toISOString(), items: [] };
    }
    const raw = fs.readFileSync(this.kbPath, "utf8");
    return JSON.parse(raw) as SkillKnowledgeBase;
  }

  /**
   * Merges new items into the knowledge base, deduplicates by id,
   * prunes to MAX_SKILL_ITEMS (keeping newest by fetchedAt), and persists.
   * Returns the count of genuinely new items added.
   */
  save(newItems: SkillEntry[]): number {
    const kb = this.load();
    const existingIds = new Set(kb.items.map((i) => i.id));

    const fresh = newItems.filter((i) => !existingIds.has(i.id));
    if (fresh.length === 0) return 0;

    const merged = [...fresh, ...kb.items].sort(
      (a, b) =>
        new Date(b.fetchedAt).getTime() - new Date(a.fetchedAt).getTime()
    );

    const pruned = merged.slice(0, MAX_SKILL_ITEMS);
    const updated: SkillKnowledgeBase = {
      lastUpdated: new Date().toISOString(),
      items: pruned,
    };

    const dir = path.dirname(this.kbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(this.kbPath, JSON.stringify(updated, null, 2), "utf8");

    return fresh.length;
  }

  query(opts: {
    source?: string;
    category?: string;
    minRelevance?: number;
    limit?: number;
  }): SkillEntry[] {
    const kb = this.load();
    let items = kb.items;

    if (opts.source) {
      items = items.filter((i) => i.source === opts.source);
    }
    if (opts.category) {
      items = items.filter((i) => i.category === opts.category);
    }
    if (opts.minRelevance !== undefined) {
      items = items.filter((i) => i.swhRelevance >= opts.minRelevance!);
    }
    if (opts.limit) {
      items = items.slice(0, opts.limit);
    }
    return items;
  }

  stats(): {
    total: number;
    bySource: Record<string, number>;
    byCategory: Record<string, number>;
  } {
    const kb = this.load();
    const bySource: Record<string, number> = {};
    const byCategory: Record<string, number> = {};

    for (const item of kb.items) {
      bySource[item.source] = (bySource[item.source] ?? 0) + 1;
      byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
    }

    return { total: kb.items.length, bySource, byCategory };
  }
}
