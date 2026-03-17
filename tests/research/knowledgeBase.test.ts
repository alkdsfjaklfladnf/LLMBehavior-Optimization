import fs from "fs";
import os from "os";
import path from "path";
import { KnowledgeBaseStore } from "../../src/research/knowledgeBase";
import { ResearchItem } from "../../src/research/types";

function makeItem(id: string, publishedAt = "2024-01-01T00:00:00Z"): ResearchItem {
  return {
    id,
    source: "huggingface_papers",
    title: `Paper ${id}`,
    summary: "Test summary",
    url: `https://huggingface.co/papers/${id}`,
    authors: ["Author A"],
    publishedAt,
    category: "new_model",
    tags: [],
    flaggedForOps: false,
    fetchedAt: new Date().toISOString(),
    relevanceScore: 0,
  };
}

describe("KnowledgeBaseStore", () => {
  let tmpDir: string;
  let kbPath: string;
  let store: KnowledgeBaseStore;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kb-test-"));
    kbPath = path.join(tmpDir, "kb.json");
    store = new KnowledgeBaseStore(kbPath);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("loads an empty KB when file does not exist", () => {
    const kb = store.load();
    expect(kb.items).toEqual([]);
  });

  it("saves new items and returns count", () => {
    const items = [makeItem("a"), makeItem("b")];
    const added = store.save(items);
    expect(added).toBe(2);
    const kb = store.load();
    expect(kb.items).toHaveLength(2);
  });

  it("deduplicates by id on second save", () => {
    store.save([makeItem("a"), makeItem("b")]);
    const added = store.save([makeItem("b"), makeItem("c")]);
    expect(added).toBe(1); // only "c" is new
    expect(store.load().items).toHaveLength(3);
  });

  it("sorts items by publishedAt descending", () => {
    store.save([
      makeItem("old", "2023-01-01T00:00:00Z"),
      makeItem("new", "2024-06-01T00:00:00Z"),
    ]);
    const items = store.load().items;
    expect(items[0].id).toBe("new");
    expect(items[1].id).toBe("old");
  });

  it("prunes to max 1000 items", () => {
    const big = Array.from({ length: 1100 }, (_, i) =>
      makeItem(`item-${i}`, `2024-01-${String(i % 28 + 1).padStart(2, "0")}T00:00:00Z`)
    );
    store.save(big);
    expect(store.load().items).toHaveLength(1000);
  });

  it("query filters by category", () => {
    const item = { ...makeItem("x"), category: "tool_release" as const };
    store.save([item, makeItem("y")]);
    const results = store.query({ category: "tool_release" });
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe("x");
  });

  it("query filters by flaggedForOps", () => {
    const flagged = { ...makeItem("flagged"), flaggedForOps: true };
    store.save([flagged, makeItem("not-flagged")]);
    const results = store.query({ flaggedForOps: true });
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe("flagged");
  });

  it("query respects limit", () => {
    store.save([makeItem("a"), makeItem("b"), makeItem("c")]);
    expect(store.query({ limit: 2 })).toHaveLength(2);
  });

  it("stats returns correct counts", () => {
    store.save([
      makeItem("a"),
      { ...makeItem("b"), category: "tool_release" as const },
    ]);
    const { total, byCategory } = store.stats();
    expect(total).toBe(2);
    expect(byCategory["new_model"]).toBe(1);
    expect(byCategory["tool_release"]).toBe(1);
  });
});
