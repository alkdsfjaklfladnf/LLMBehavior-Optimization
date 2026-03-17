import https from "https";
import { SkillEntry } from "../types";
import { SOURCES } from "../config";

/**
 * Parses YAML frontmatter from a markdown string.
 * Returns key-value pairs from the frontmatter block (--- ... ---).
 */
function parseFrontmatter(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fmMatch) return result;

  for (const line of fmMatch[1].split("\n")) {
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const value = line.slice(colonIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (key) result[key] = value;
  }
  return result;
}

function httpsGet(url: string, headers: Record<string, string> = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    https
      .get(
        {
          hostname: parsed.hostname,
          path: parsed.pathname + parsed.search,
          headers: {
            "User-Agent": "SWH-skill-search/1.0",
            ...headers,
          },
        },
        (res) => {
          if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            res.resume();
            return httpsGet(res.headers.location, headers).then(resolve).catch(reject);
          }
          let data = "";
          res.on("data", (chunk) => (data += chunk));
          res.on("end", () => resolve(data));
        }
      )
      .on("error", reject);
  });
}

/**
 * Fetches skill Markdown files from NousResearch/hermes-agent GitHub repo.
 * Parses agentskills.io format (YAML frontmatter + Markdown body).
 * Returns SkillEntry[] with semanticSummary/capabilities/securityFlags/swhRelevance as defaults.
 */
export async function fetchHermesSkills(opts?: {
  githubToken?: string;
}): Promise<SkillEntry[]> {
  const entries: SkillEntry[] = [];
  const headers: Record<string, string> = {};

  if (opts?.githubToken) {
    headers["Authorization"] = `token ${opts.githubToken}`;
  }

  // Fetch listing of skill files from GitHub API
  const listUrl = `${SOURCES.GITHUB_API_BASE}/repos/${SOURCES.HERMES_REPO}/contents/${SOURCES.HERMES_SKILLS_PATH}`;

  let skillFiles: Array<{ name: string; download_url: string }>;
  try {
    const response = await httpsGet(listUrl, headers);
    const parsed = JSON.parse(response);
    if (!Array.isArray(parsed)) {
      // Might be a "Not Found" or rate-limit response — return empty
      console.warn(`[hermes] Unexpected response from GitHub API: ${JSON.stringify(parsed).slice(0, 100)}`);
      return [];
    }
    skillFiles = parsed.filter(
      (f: { name?: string; download_url?: string }) =>
        f.name && f.name.endsWith(".md") && f.download_url
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[hermes] Failed to list skill files: ${msg}`);
    return [];
  }

  for (const file of skillFiles) {
    try {
      const content = await httpsGet(file.download_url, headers);
      const fm = parseFrontmatter(content);

      const name = fm["name"] || file.name.replace(/\.md$/, "");
      const description = fm["description"] || fm["trigger"] || "";
      const category = fm["category"] || "general";
      const rawUrl = `${SOURCES.GITHUB_RAW_BASE}/${SOURCES.HERMES_REPO}/${SOURCES.HERMES_BRANCH}/${SOURCES.HERMES_SKILLS_PATH}/${file.name}`;

      const id = `hermes_${name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")}`;

      entries.push({
        id,
        source: "hermes",
        name,
        description,
        semanticSummary: "",
        capabilities: [],
        category,
        url: rawUrl,
        securityFlags: [],
        swhRelevance: 0,
        fetchedAt: new Date().toISOString(),
        scannedAt: "",
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`[hermes] Failed to fetch ${file.name}: ${msg}`);
    }
  }

  return entries;
}
