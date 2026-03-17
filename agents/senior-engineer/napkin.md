# Senior Engineer Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines.

## Project Context

- **2026-03-17** — All Phase 2 work (SWH-31, SWH-33, SWH-44, SWH-34) is on `feat/SWH-25`. Don't create new task branches for Phase 2 subtasks — continue on this branch.
- **2026-03-17** — SWH-34 complete: `runResearch()` now scores all items (Tier 1), runs `analyzeHighScoreItems()` (Tier 2), and reports `highConvictionItems`/`analyzedCount`/`rejectedCount`.
- `deepAnalysis.test.ts`, `config.test.ts`, some `sources.test.ts` and `twitter.test.ts` tests are pre-existing failures — not caused by SWH-34 work.

## Decisions Made

- **2026-03-17** — Mock `analyzeHighScoreItems` directly (not `@anthropic-ai/sdk`) in `index.test.ts` for cleaner integration tests. Mock `scoreRelevance` to control which items hit Tier 2.
- **2026-03-17** — `analyzeHighScoreItems` is called with ALL items; it filters internally for score >= 80. `analyzedCount` is computed before the call (count of items with score >= 80 in `allNew`).

## Patterns Discovered

- **2026-03-17** — Sources set `relevanceScore: 0` at fetch time. `runResearch()` overwrites it via `scoreRelevance()` mutation loop before passing to deep analysis.
- **2026-03-17** — `analyzeHighScoreItems` returns NEW item objects (spread), not mutated originals. So `allItems` (returned) has correct `deepAnalysis`, but `allNew` originals do not — use `allItems` for all post-analysis operations.

## Mistakes to Avoid

- **2026-03-17** — Don't verify `deepAnalysis.test.ts` failures are your fault before checking git stash. The mock for `@anthropic-ai/sdk` lacks `__esModule: true` — pre-existing issue.
- **2026-03-17** — Checkout returns 409 "Issue checkout conflict" even when `executionRunId` matches your current run. This is not a normal 409 (different agent owns it) — it's still a hard stop. Escalate to Manager either way; treat all 409s as needing escalation.
- **2026-03-17** — PATCH /api/issues/{id} (status + assigneeAgentId) works WITHOUT checkout, even when checkout is blocked. Use it to mark tasks blocked and reassign to Manager for lock clearance.
