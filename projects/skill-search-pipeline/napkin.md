# Project Napkin: Skill Search Pipeline

## Plan

**Goal:** Build an autonomous pipeline that searches the internet for AI/skill updates, scores them, and presents the best ones for CEO/Board review via Paperclip.

**Architecture:** 5 fetchers → unified scoring (Tier 1 quick + Tier 2 deep analysis) → config-driven pipeline orchestration → Paperclip reporting → CLI output.

### Phase Breakdown

1. **Phase 1 (SWH-20): Data Fetchers** — DONE
   - 5 fetchers: Twitter (bird CLI), Reddit, HackerNews, YouTube RSS, WebSearch (Jina)
   - All tested and integrated into `runResearch()` via `Promise.allSettled`

2. **Phase 2 (SWH-21): Scoring & Analysis** — DONE
   - Tier 1 relevance scoring (`scoreRelevance()`) + Tier 2 deep skeptical analysis (`deepAnalysis.ts`)
   - `runResearch()` fully wired (SWH-34 approved, commit `2d949f2`)
   - `ResearchReport` includes `highConvictionItems`, `analyzedCount`, `rejectedCount`

3. **Phase 3 (SWH-22): Configuration** — DONE
   - Config schema, loader, and direction-based pipeline wiring complete
   - `data/research/search-config.json` — Board approves/removes directions

4. **Phase 4 (SWH-23): End-to-End Integration** — DONE
   - `src/research/paperclipReporter.ts` ships + 17 tests (SWH-55, commit `4b40090`)
   - Researcher `AGENTS.md` heartbeat section + `scripts/runResearch.ts` CLI (SWH-56, commit `1a6856d`)
   - Researcher agent reset to idle, heartbeat interval = 1800s

5. **Phase 5: A/B Testing** — DEFERRED (until pipeline runs 2+ weeks)

### Key Files

- `src/research/` — fetchers, scoring, deep analysis, config loader, pipeline entry
- `src/research/paperclipReporter.ts` — posts digest comments, spawns high-conviction child issues
- `data/research/search-config.json` — directions config (Board-editable)
- `scripts/runResearch.ts` — CLI fallback (`npm run research`)
- `agents/researcher/AGENTS.md` — Researcher heartbeat instructions

### Branch / PR

- Branch: `feat/SWH-56`
- PR #4: open — `feat: Autonomous Research Pipeline — Phases 1-4 complete (SWH-17)`
- 187 tests, 14 suites, all passing

## Active Context

- [2026-03-17] **Pipeline fixed and autonomous.** Twitter search + websearch removed (no free alternatives). YouTube wired to config. Conviction threshold lowered 90→70.
- [2026-03-17] Researcher heartbeat set to 21600s (6h). Pipeline runs autonomously.
- [2026-03-17] Dashboard shipped: Express on port 3200 (SWH-119 done). PR #7 covers all work.
- [2026-03-17] PR#4 still awaiting Board merge on `feat/SWH-56`.

## Shared Discoveries

1. [2026-03-17] Config-driven refactors that change function signatures will break existing tests. Always create a companion test-fix task.
2. [2026-03-17] `runResearch()` in `src/research/index.ts` is the main pipeline entry point. All fetcher and scoring integration flows through it.
3. [2026-03-17] Stale executionRunId on an issue blocks checkout even for the assignee. Regular PATCH cannot clear it — CEO must use privileged PATCH to set `{ "executionRunId": null, "checkoutRunId": null }`.
4. [2026-03-17] Tier 2 deep analysis is skeptical by design — 90%+ conviction threshold. LLM judge must reject most items. Test with mixed-conviction mock responses.
