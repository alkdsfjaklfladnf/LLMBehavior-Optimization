import https from "https";
import zlib from "zlib";

/**
 * Downloads binary data from an HTTPS URL.
 * Follows redirects up to maxRedirects times.
 */
function httpsGetBinary(url: string, maxRedirects = 5): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    https
      .get(
        {
          hostname: parsed.hostname,
          path: parsed.pathname + parsed.search,
          headers: { "User-Agent": "SWH-skill-search/1.0" },
        },
        (res) => {
          // Follow redirects
          if (
            res.statusCode &&
            res.statusCode >= 300 &&
            res.statusCode < 400 &&
            res.headers.location
          ) {
            if (maxRedirects <= 0) {
              res.resume();
              return reject(new Error("Too many redirects"));
            }
            const location = res.headers.location.startsWith("http")
              ? res.headers.location
              : `https://${parsed.hostname}${res.headers.location}`;
            res.resume();
            return httpsGetBinary(location, maxRedirects - 1)
              .then(resolve)
              .catch(reject);
          }

          if (res.statusCode !== 200) {
            res.resume();
            return reject(new Error(`HTTP ${res.statusCode}`));
          }

          const chunks: Buffer[] = [];
          res.on("data", (chunk: Buffer) => chunks.push(chunk));
          res.on("end", () => resolve(Buffer.concat(chunks)));
        }
      )
      .on("error", reject);
  });
}

/**
 * Parses local file headers in a ZIP buffer to find and extract a target file.
 * Supports stored (method 0) and deflated (method 8) entries.
 *
 * ClawHub has no standalone JSON API for skill content. The download endpoint
 * at https://clawhub.ai/api/v1/download?slug={slug} returns a ZIP bundle
 * containing SKILL.md plus scripts and other assets. We extract SKILL.md here.
 */
function extractFileFromZip(buffer: Buffer, targetPath: string): string | null {
  let offset = 0;

  while (offset + 30 <= buffer.length) {
    // Local file header signature: PK\x03\x04 = 0x04034b50
    if (buffer.readUInt32LE(offset) !== 0x04034b50) {
      break;
    }

    const compressionMethod = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const fileNameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);

    const nameStart = offset + 30;
    const dataStart = nameStart + fileNameLength + extraLength;
    const fileName = buffer.toString("utf8", nameStart, nameStart + fileNameLength);

    if (fileName === targetPath) {
      const compressedData = buffer.subarray(dataStart, dataStart + compressedSize);
      if (compressionMethod === 0) {
        // Stored — no compression
        return compressedData.toString("utf8");
      } else if (compressionMethod === 8) {
        // Deflated
        return zlib.inflateRawSync(compressedData).toString("utf8");
      }
      // Unknown compression method — skip
      return null;
    }

    offset = dataStart + compressedSize;
  }

  return null;
}

/**
 * Derives the skill slug from a ClawHub URL.
 * Handles /skills/{slug} and /{owner}/{slug} patterns.
 */
function deriveSlug(clawhubUrl: string, fallback: string): string {
  try {
    const parts = new URL(clawhubUrl).pathname.split("/").filter(Boolean);
    return parts[parts.length - 1] ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * Attempts to fetch SKILL.md content for a given skill from ClawHub.
 * Falls back to empty string if ClawHub is unavailable or the skill is not found.
 * Returns the raw SKILL.md string, or empty string if unavailable.
 *
 * Note: ClawHub does not expose a JSON API for skill content. This function
 * uses the ClawHub bundle download endpoint (/api/v1/download?slug=) which
 * returns a ZIP archive. SKILL.md is extracted from that archive.
 */
export async function fetchClawHubSkillContent(
  skillName: string,
  clawhubUrl: string, // e.g. "https://clawhub.ai/skills/commit-helper"
  opts?: { githubToken?: string }
): Promise<string> {
  const slug = deriveSlug(
    clawhubUrl,
    skillName.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  );

  const downloadUrl = `https://clawhub.ai/api/v1/download?slug=${encodeURIComponent(slug)}`;

  try {
    const buffer = await httpsGetBinary(downloadUrl);
    const skillMd = extractFileFromZip(buffer, "SKILL.md");

    if (skillMd !== null) {
      return skillMd;
    }

    console.warn(`[clawhub] SKILL.md not found in bundle for skill: ${slug}`);
    return "";
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[clawhub] Failed to fetch skill content for ${slug}: ${msg}`);
    return "";
  }
}
