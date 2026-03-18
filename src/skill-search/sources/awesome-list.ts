import https from "https";
import { SkillEntry } from "../types";
import { SOURCES } from "../config";

/**
 * Helper function to fetch data from HTTPS URLs
 */
function httpsGet(url: string, headers: Record<string, string> = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    const options = new URL(url);
    https
      .get(
        {
          hostname: options.hostname,
          path: options.pathname + options.search,
          headers: {
            "User-Agent": "SWH-skill-search/1.0",
            ...headers,
          },
        },
        (res) => {
          let data = "";
          res.on("data", (chunk) => (data += chunk));
          res.on("end", () => resolve(data));
        }
      )
      .on("error", reject);
  });
}

/**
 * Parses markdown content to extract skill entries
 * Expects format: - [Skill Name](url) - description text
 */
export function parseMarkdownSkills(
  markdown: string,
  category: string
): SkillEntry[] {
  const entries: SkillEntry[] = [];
  const lines = markdown.split("\n");

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("-")) continue;

    // Extract [name](url) - description pattern
    const linkMatch = trimmed.match(/\[([^\]]+)\]\(([^)]+)\)\s*-?\s*(.*)?/);
    if (!linkMatch) continue;

    const name = linkMatch[1];
    const url = linkMatch[2];
    const description = linkMatch[3] || "";

    const id = `awesome_${name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "-")
      .replace(/-+/g, "-")}`;

    entries.push({
      id,
      source: "awesome",
      name,
      description,
      semanticSummary: "",
      capabilities: [],
      category,
      url,
      securityFlags: [],
      swhRelevance: 0,
      fetchedAt: new Date().toISOString(),
      scannedAt: "",
    });
  }

  return entries;
}

/**
 * Fetches skills from VoltAgent/awesome-openclaw-skills GitHub repo
 * Parses category markdown files to extract skill entries
 * Returns SkillEntry[] with semanticSummary/capabilities/securityFlags/swhRelevance left as defaults
 */
export async function fetchAwesomeListSkills(opts?: {
  maxCategories?: number; // limit categories fetched (for testing, defaults to all)
  githubToken?: string; // optional, passed as Authorization header for higher rate limits
}): Promise<SkillEntry[]> {
  const entries: SkillEntry[] = [];
  const headers: Record<string, string> = {};

  if (opts?.githubToken) {
    headers["Authorization"] = `token ${opts.githubToken}`;
  }

  // Fetch category index from GitHub API
  const indexUrl = `${SOURCES.GITHUB_API_BASE}/repos/${SOURCES.AWESOME_LIST_REPO}/contents/categories`;
  let categoryFiles: Array<{ name: string }>;

  try {
    const indexResponse = await httpsGet(indexUrl, headers);
    const parsed = JSON.parse(indexResponse);
    if (!Array.isArray(parsed)) {
      throw new Error("Expected array response from GitHub API");
    }
    categoryFiles = parsed.filter((f) => f.name && f.name.endsWith(".md"));
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to fetch category index: ${msg}`);
  }

  // Limit categories if requested
  const filesToFetch = opts?.maxCategories
    ? categoryFiles.slice(0, opts.maxCategories)
    : categoryFiles;

  // Fetch and parse each category file
  for (const file of filesToFetch) {
    const category = file.name.replace(/\.md$/, "");
    const rawUrl = `${SOURCES.GITHUB_RAW_BASE}/${SOURCES.AWESOME_LIST_REPO}/${SOURCES.AWESOME_LIST_BRANCH}/categories/${file.name}`;

    try {
      const content = await httpsGet(rawUrl, headers);
      const skillsFromCategory = parseMarkdownSkills(content, category);
      entries.push(...skillsFromCategory);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`[awesome-list] Failed to fetch ${file.name}: ${msg}`);
      // Continue with next file instead of failing entirely
    }
  }

  return entries;
}
