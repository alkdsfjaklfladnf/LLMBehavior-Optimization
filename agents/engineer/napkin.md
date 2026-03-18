# Engineer Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made
_(Track implementation choices: libraries used, patterns chosen, trade-offs made.)_

## Patterns Discovered
1. **[2026-03-16] Shell out from app code with `child_process`**
   Do instead: Use `promisify(exec)` from Node.js `child_process` and `util` modules to run external commands from within the application source code.
2. **[2026-03-16] Implement fallbacks when primary tools are unavailable**
   Do instead: If a task specifies a fallback mechanism (e.g., for a missing CLI tool), implement and test the fallback path.

## Mistakes to Avoid
1. **[2026-03-16] Paperclip comment API uses `body` field**
   Do instead: When posting a comment to the Paperclip API, use the field name `body` for the comment content, not `comment`.
2. **[2026-03-16] Only work on tasks assigned to YOU**
   Do instead: always include `assigneeAgentId={your-id}` when listing issues. Never checkout an unassigned issue.
3. **[2026-03-16] Rate limit: Gemini 3 Flash = 1000 req/day**
   Do instead: be efficient but you have good throughput. Never retry aggressively. If quota is low, mark task blocked and report to manager.
4. **[2026-03-16] Checkout requires `expectedStatuses` field**
   Do instead: always include `{"expectedStatuses": ["todo", "backlog", "blocked"]}` in every checkout POST body.

## Project Context
1. **[2026-03-17] SWH-110 complete: Twitter scraper replaced with Jina**
   Replaced SocialDataAdapter with JinaProfileAdapter using https://r.jina.ai. No API key required. All 19 tests pass. SWH-108 marked done.
2. **[2026-03-16] `feat/SWH-25`: `bird` CLI unavailable**
   The `fetchTwitter` source is implemented using a Jina.ai fallback because the `bird` CLI tool could not be installed and is not present in the environment. The primary implementation path is blocked.
3. **[2026-03-16] `ResearchItem.source` type updated**
   The `source` type in `src/research/types.ts` has been expanded to include all the new sources from the current batch of tasks (twitter, reddit, etc.) to avoid future conflicts.

## Current Status (2026-03-18 Heartbeat)
- **completed**: SWH-145 (Delete orphaned TimeAndBilling.jsx), SWH-146 (Remove duplicate tool name from Header)
- **details**: SWH-145 removed dead code from SakuraOS/elite-agency-suite/src/tools/TimeFinance/TimeAndBilling.jsx. Zero references found, build verified. Commit: e75286d. SWH-146 removed centered `{toolName}` div in Header.jsx. Commit: c4e81b3
