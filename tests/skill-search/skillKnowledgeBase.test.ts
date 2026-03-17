import { describe, it, expect, beforeEach, afterEach } from "@jest/globals";
import * as os from "os";
import * as path from "path";
import * as fs from "fs";
import { SkillKnowledgeBaseStore } from "../../src/skill-search/skillKnowledgeBase";
import { SkillEntry } from "../../src/skill-search/types";

describe("SkillKnowledgeBaseStore", () => {
  let testKbPath: string;
  let store: SkillKnowledgeBaseStore;

  beforeEach(() => {
    // Create a unique temp directory for each test
    testKbPath = path.join(os.tmpdir(), `skill-kb-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    store = new SkillKnowledgeBaseStore(testKbPath);
  });

  afterEach(() => {
    // Clean up temp directory
    if (fs.existsSync(testKbPath)) {
      fs.rmSync(testKbPath, { recursive: true });
    }
  });

  it("should save and load items", () => {
    const items: SkillEntry[] = [
      {
        id: "awesome_skill1",
        source: "awesome",
        name: "Skill 1",
        description: "First skill",
        semanticSummary: "",
        capabilities: [],
        category: "automation",
        url: "http://example.com/1",
        securityFlags: [],
        swhRelevance: 50,
        fetchedAt: new Date().toISOString(),
        scannedAt: "",
      },
      {
        id: "awesome_skill2",
        source: "awesome",
        name: "Skill 2",
        description: "Second skill",
        semanticSummary: "",
        capabilities: [],
        category: "automation",
        url: "http://example.com/2",
        securityFlags: [],
        swhRelevance: 60,
        fetchedAt: new Date().toISOString(),
        scannedAt: "",
      },
      {
        id: "awesome_skill3",
        source: "awesome",
        name: "Skill 3",
        description: "Third skill",
        semanticSummary: "",
        capabilities: [],
        category: "testing",
        url: "http://example.com/3",
        securityFlags: [],
        swhRelevance: 70,
        fetchedAt: new Date().toISOString(),
        scannedAt: "",
      },
    ];

    const added = store.save(items);
    expect(added).toBe(3);

    const kb = store.load();
    expect(kb.items.length).toBe(3);
    expect(kb.items[0].name).toMatch(/Skill [123]/);
  });

  it("should deduplicate by id", () => {
    const item1: SkillEntry = {
      id: "awesome_duplicate",
      source: "awesome",
      name: "Duplicate Skill",
      description: "First version",
      semanticSummary: "",
      capabilities: [],
      category: "automation",
      url: "http://example.com/dup",
      securityFlags: [],
      swhRelevance: 50,
      fetchedAt: new Date().toISOString(),
      scannedAt: "",
    };

    const item2: SkillEntry = {
      ...item1,
      description: "Second version (should not be added)",
    };

    const firstSave = store.save([item1]);
    expect(firstSave).toBe(1);

    const secondSave = store.save([item2]);
    expect(secondSave).toBe(0); // No new items

    const kb = store.load();
    expect(kb.items.length).toBe(1);
  });

  it("should query by source", () => {
    const items: SkillEntry[] = [
      {
        id: "awesome_1",
        source: "awesome",
        name: "Awesome Skill 1",
        description: "desc",
        semanticSummary: "",
        capabilities: [],
        category: "automation",
        url: "http://example.com/awesome1",
        securityFlags: [],
        swhRelevance: 50,
        fetchedAt: new Date().toISOString(),
        scannedAt: "",
      },
      {
        id: "awesome_2",
        source: "awesome",
        name: "Awesome Skill 2",
        description: "desc",
        semanticSummary: "",
        capabilities: [],
        category: "automation",
        url: "http://example.com/awesome2",
        securityFlags: [],
        swhRelevance: 60,
        fetchedAt: new Date().toISOString(),
        scannedAt: "",
      },
      {
        id: "hermes_1",
        source: "hermes",
        name: "Hermes Skill",
        description: "desc",
        semanticSummary: "",
        capabilities: [],
        category: "automation",
        url: "http://example.com/hermes",
        securityFlags: [],
        swhRelevance: 55,
        fetchedAt: new Date().toISOString(),
        scannedAt: "",
      },
    ];

    store.save(items);

    const awesomeSkills = store.query({ source: "awesome" });
    expect(awesomeSkills.length).toBe(2);
    expect(awesomeSkills.every((s) => s.source === "awesome")).toBe(true);

    const hermesSkills = store.query({ source: "hermes" });
    expect(hermesSkills.length).toBe(1);
    expect(hermesSkills[0].source).toBe("hermes");
  });

  it("should return correct stats", () => {
    const items: SkillEntry[] = [
      {
        id: "awesome_1",
        source: "awesome",
        name: "Awesome Skill",
        description: "desc",
        semanticSummary: "",
        capabilities: [],
        category: "automation",
        url: "http://example.com/1",
        securityFlags: [],
        swhRelevance: 50,
        fetchedAt: new Date().toISOString(),
        scannedAt: "",
      },
      {
        id: "awesome_2",
        source: "awesome",
        name: "Another Awesome",
        description: "desc",
        semanticSummary: "",
        capabilities: [],
        category: "testing",
        url: "http://example.com/2",
        securityFlags: [],
        swhRelevance: 60,
        fetchedAt: new Date().toISOString(),
        scannedAt: "",
      },
      {
        id: "hermes_1",
        source: "hermes",
        name: "Hermes Skill",
        description: "desc",
        semanticSummary: "",
        capabilities: [],
        category: "automation",
        url: "http://example.com/3",
        securityFlags: [],
        swhRelevance: 55,
        fetchedAt: new Date().toISOString(),
        scannedAt: "",
      },
    ];

    store.save(items);

    const stats = store.stats();
    expect(stats.total).toBe(3);
    expect(stats.bySource["awesome"]).toBe(2);
    expect(stats.bySource["hermes"]).toBe(1);
    expect(stats.byCategory["automation"]).toBe(2);
    expect(stats.byCategory["testing"]).toBe(1);
  });
});
