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
- [2026-03-17] **SWH-120 COMPLETE. PR #8 open: feat(SWH-120) full skill search engine.** Branch: `feat/SWH-129`. 324/324 tests. SWH-120 marked in_review. All subtasks done (T4 cancelled — hermes.ts built in T5). Ready for CEO to merge → main.
- [2026-03-18] **Phase 2 COMPLETE (SWH-130 done).** All 4 subtasks done: SWH-134 (evaluator), SWH-135 (security scanner), SWH-136 (rebuilder), SWH-137 (integration). PR #11 open (feat/SWH-137 → main). 365/365 tests. Full 5-step pipeline: fetch→scan→evaluate→security scan→rebuild. Awaiting Board merge.

## Shared Discoveries

8. [2026-03-18] **Parallel agent commits:** SWH-136 (rebuilder) and SWH-134 (evaluator) ran concurrently. SWH-136 added `EvaluationScore` + evaluation fields + rebuild fields to types.ts before SWH-134 started its commit — SWH-134 found types.ts already correct in HEAD. When parallel tasks touch the same shared file, verify HEAD state before re-editing.



1. [2026-03-17] Config-driven refactors that change function signatures will break existing tests. Always create a companion test-fix task.
5. [2026-03-17] ClawHub API: No JSON API at `/api/skills/{slug}` (404). The download endpoint `https://clawhub.ai/api/v1/download?slug={slug}` returns a ZIP bundle with SKILL.md, scripts, and `_meta.json`. Use `https` + `zlib.inflateRawSync` for DEFLATE, or method-0 (stored) for uncompressed entries. Slug = last path segment of the clawhub URL.
6. [2026-03-17] Skill-search scanner uses OpenRouter mistral-small (same pattern as `src/skills/extractor.ts`). Model ID: `mistralai/mistral-small`. swhRelevance tiebreaker must be applied ONLY after a query match is confirmed — otherwise all non-zero relevance entries falsely score > 0 for any query.
7. [2026-03-17] SWH-128 (T4: hermes.ts) was still todo when T5 was implemented. A functional hermes.ts was created as part of T5 (parses agentskills.io YAML frontmatter from GitHub). If T4 replaces it, no other changes are needed — hermes.ts is only imported by index.ts.
2. [2026-03-17] `runResearch()` in `src/research/index.ts` is the main pipeline entry point. All fetcher and scoring integration flows through it.
3. [2026-03-17] Stale executionRunId on an issue blocks checkout even for the assignee. Regular PATCH cannot clear it — CEO must use privileged PATCH to set `{ "executionRunId": null, "checkoutRunId": null }`.
4. [2026-03-17] Tier 2 deep analysis is skeptical by design — 90%+ conviction threshold. LLM judge must reject most items. Test with mixed-conviction mock responses.
