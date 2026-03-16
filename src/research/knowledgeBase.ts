import fs from "fs";
import path from "path";
import { KnowledgeBase, ResearchItem } from "./types";

const MAX_ITEMS = 1000;
const DEFAULT_KB_PATH = path.join(
  process.cwd(),
  "data",
  "research",
  "knowledge-base.json"
);

export class KnowledgeBaseStore {
  private kbPath: string;

  constructor(kbPath = DEFAULT_KB_PATH) {
    this.kbPath = kbPath;
  }

  load(): KnowledgeBase {
    if (!fs.existsSync(this.kbPath)) {
      return { lastUpdated: new Date().toISOString(), items: [] };
    }
    const raw = fs.readFileSync(this.kbPath, "utf8");
    return JSON.parse(raw) as KnowledgeBase;
  }

  /**
   * Merges new items into the knowledge base, deduplicates by id,
   * prunes to MAX_ITEMS (keeping newest), and persists.
   * Returns the count of genuinely new items added.
   */
  save(newItems: ResearchItem[]): number {
    const kb = this.load();
    const existingIds = new Set(kb.items.map((i) => i.id));

    const fresh = newItems.filter((i) => !existingIds.has(i.id));
    if (fresh.length === 0) return 0;

    const merged = [...fresh, ...kb.items].sort(
      (a, b) =>
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );

    const pruned = merged.slice(0, MAX_ITEMS);
    const updated: KnowledgeBase = {
      lastUpdated: new Date().toISOString(),
      items: pruned,
    };

    const dir = path.dirname(this.kbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(this.kbPath, JSON.stringify(updated, null, 2), "utf8");

    return fresh.length;
  }

  query(opts: {
    category?: string;
    flaggedForOps?: boolean;
    limit?: number;
  }): ResearchItem[] {
    const kb = this.load();
    let items = kb.items;

    if (opts.category) {
      items = items.filter((i) => i.category === opts.category);
    }
    if (opts.flaggedForOps !== undefined) {
      items = items.filter((i) => i.flaggedForOps === opts.flaggedForOps);
    }
    if (opts.limit) {
      items = items.slice(0, opts.limit);
    }
    return items;
  }

  stats(): { total: number; byCategory: Record<string, number> } {
    const kb = this.load();
    const byCategory: Record<string, number> = {};
    for (const item of kb.items) {
      byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
    }
    return { total: kb.items.length, byCategory };
  }
}
