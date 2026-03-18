/**
 * digest-cron.ts
 *
 * Standalone script: fetches top HuggingFace papers and posts a markdown digest
 * comment to SWH-106 via the Paperclip API.
 *
 * Usage:
 *   npx ts-node src/research/digest-cron.ts
 *   npm run research:digest
 *
 * Required env vars:
 *   PAPERCLIP_API_URL  — base URL of the Paperclip API (e.g. http://127.0.0.1:3100)
 *   PAPERCLIP_API_KEY  — short-lived JWT for API auth
 */

import { fetchUrl } from "./http";

const HF_PAPERS_URL = "https://huggingface.co/api/papers?limit=10";
const DIGEST_ISSUE_ID = "079880a0-9eb4-49d8-a956-1602a74597d8";

interface HFPaper {
  id: string;
  title: string;
  summary?: string;
  publishedAt?: string;
  authors?: Array<{ name: string }>;
  upvotes?: number;
}

export async function fetchPapers(): Promise<HFPaper[]> {
  const raw = await fetchUrl(HF_PAPERS_URL);
  const data = JSON.parse(raw) as unknown;
  if (!Array.isArray(data)) {
    throw new Error("Unexpected response from HuggingFace API: expected array");
  }
  return data as HFPaper[];
}

export function formatDigest(papers: HFPaper[]): string {
  const now = new Date().toISOString();
  const lines: string[] = [
    `## Daily AI Research Digest`,
    ``,
    `**Generated:** ${now}`,
    `**Source:** [HuggingFace Papers](https://huggingface.co/papers)`,
    `**Count:** ${papers.length} papers`,
    ``,
    `---`,
    ``,
  ];

  for (const paper of papers) {
    const title = paper.title ?? "(untitled)";
    const rawSummary = (paper.summary ?? "").slice(0, 400);
    const summary = rawSummary.length > 0 ? rawSummary : "_No abstract available._";
    const authors =
      (paper.authors ?? []).map((a) => a.name).join(", ") || "Unknown";
    const published = paper.publishedAt ? paper.publishedAt.slice(0, 10) : "Unknown";
    const upvotes = paper.upvotes ?? 0;
    const url = `https://huggingface.co/papers/${paper.id}`;

    lines.push(`### [${title}](${url})`);
    lines.push(
      `**Authors:** ${authors} | **Published:** ${published} | **Upvotes:** ${upvotes}`
    );
    lines.push(``);
    lines.push(summary);
    lines.push(``);
    lines.push(`---`);
    lines.push(``);
  }

  return lines.join("\n");
}

export async function postDigestComment(
  body: string,
  apiUrl: string,
  apiKey: string
): Promise<string> {
  const res = await fetch(
    `${apiUrl}/api/issues/${DIGEST_ISSUE_ID}/comments`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ body }),
    }
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to post digest comment: ${res.status} ${text}`);
  }

  const json = (await res.json()) as { id: string };
  return json.id;
}

async function main(): Promise<void> {
  const apiUrl = process.env.PAPERCLIP_API_URL;
  const apiKey = process.env.PAPERCLIP_API_KEY;

  if (!apiUrl) {
    throw new Error("PAPERCLIP_API_URL environment variable is required");
  }
  if (!apiKey) {
    throw new Error("PAPERCLIP_API_KEY environment variable is required");
  }

  console.log("Fetching top HuggingFace papers...");
  const papers = await fetchPapers();

  if (papers.length === 0) {
    throw new Error("No papers returned from HuggingFace API");
  }

  console.log(`Fetched ${papers.length} papers.`);

  const digest = formatDigest(papers);

  console.log("Posting digest comment to SWH-106...");
  const commentId = await postDigestComment(digest, apiUrl, apiKey);

  console.log(`Digest posted successfully. Comment ID: ${commentId}`);
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((err: Error) => {
      console.error(`[digest-cron] Error: ${err.message}`);
      process.exit(1);
    });
}
