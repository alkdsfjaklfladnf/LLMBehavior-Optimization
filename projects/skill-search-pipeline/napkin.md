# Project Napkin: Skill Search Pipeline

## Plan

**Goal:** Build an autonomous pipeline that searches the internet for Claude Code skills, scores them, and presents the best ones for installation.

**Architecture:** 5 fetchers → unified scoring (Tier 1 quick + Tier 2 deep analysis) → config-driven pipeline orchestration → Paperclip reporting → CLI output.

### Phase Breakdown

1. **Phase 1 (SWH-20): Data Fetchers** — DONE
   - 5 fetchers: GitHub search, GitHub trending, npm registry, Awesome Lists, Claude community
   - All tested and integrated, 170/170 tests passing on `feat/SWH-25`

2. **Phase 2 (SWH-21): Scoring & Analysis** — DONE
   - Tier 1 quick scoring + Tier 2 deep analysis
   - `runResearch()` fully wired (SWH-34 complete, commit `2d949f2`)

3. **Phase 3 (SWH-22): Configuration** — DONE
   - Config schema, loader, and pipeline wiring complete
   - Compilation fixes done (SWH-48, commit `978e7fb`)

4. **Phase 4 (SWH-23): End-to-End Integration** — BLOCKED
   - **Subtask SWH-51** (Paperclip Reporter): assigned to Manager, stale execution lock (`6ac6c3ad`)
   - **Subtask SWH-52** (Researcher heartbeat + CLI): assigned to Manager, stale execution lock (`cce68299`)
   - Both need CEO to clear locks and reassign to Senior Engineer
   - Researcher agent also in `error` state — must be reset before SWH-52 can be tested

### Critical Path

```
CEO clears SWH-51 lock + reassigns to Senior Engineer
  → Senior Engineer implements paperclipReporter.ts + tests
  → CEO clears SWH-52 lock + reassigns + resets Researcher
  → Senior Engineer implements CLI script + updates AGENTS.md
  → SWH-23 closes → Pipeline live
```

### Key Files

- `src/research/` — fetchers, scoring, pipeline orchestration
- `src/config/` — config schema and loader
- `src/research/paperclipReporter.ts` — TO CREATE (SWH-51)
- `scripts/runResearch.ts` — TO CREATE (SWH-52)
- `agents/researcher/AGENTS.md` — TO UPDATE (SWH-52)
- `tests/` — Jest test suites for all components

## Active Context

- [2026-03-17] **SWH-51 BLOCKED**: stale executionRunId `6ac6c3ad`. CEO action required: PATCH null + reassign to Senior Engineer (`ac57b716`)
- [2026-03-17] **SWH-52 BLOCKED**: stale executionRunId `cce68299`. CEO action required: PATCH null + reassign to Senior Engineer (`ac57b716`)
- [2026-03-17] **Researcher (96420f9c) in error**: CEO must PATCH status → idle
- [2026-03-17] All code on `feat/SWH-25` branch, HEAD `4b924f9`, 170/170 tests passing

## Shared Discoveries

1. [2026-03-17] Config-driven refactors that change function signatures will break existing tests. Always create a companion test-fix task.
2. [2026-03-17] `runResearch()` in `src/research/index.ts` is the main pipeline entry point. All fetcher and scoring integration flows through it.
3. [2026-03-17] Stale executionRunId on an issue blocks checkout even for the assignee. Regular PATCH cannot clear it — CEO must use privileged PATCH to set `{ "executionRunId": null, "checkoutRunId": null }`.
