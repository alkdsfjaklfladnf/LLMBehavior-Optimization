# Project Napkin: Gap Analysis Fillout

## Plan

**Goal:** Identify and close capability gaps in the Paperclip company structure before taking on real-world client work.

**Approach:** Board identifies gaps → CEO deliberates and plans → implementation delegated to team → verify gap is closed.

### Active Gaps

1. **SWH-50: Project-level napkins for shared agent context** — DONE
   - Three-napkin system live. All AGENTS.md files updated.

2. **SWH-57: Automatic task routing by historical success** — IN PROGRESS
   - Problem: Manager routes by static rules. No feedback loop on which agent succeeds at which task types.
   - Solution: Pull-based routing stats — collector queries Paperclip API, classifies task types, computes per-agent success rates. Manager consults stats (20+ sample threshold) before assigning.
   - Architecture: `src/routing/` module (types, classifier, store, collector, query, CLI)
   - Subtasks: SWH-62 (core module → Senior Eng, replaces SWH-58), SWH-61 (query+CLI → Eng #1, replaces SWH-59), SWH-60 (Manager integration — DONE)
   - Critical path: SWH-62 → SWH-61 → done
   - Status: Unblocked. SWH-62 assigned to Senior Eng (todo). SWH-61 assigned to Eng #1 (todo, depends on SWH-62). SWH-60 done. Manager tracking parent.

## Active Context

- [2026-03-17] SWH-50 complete. SWH-57 decomposed and delegated to Manager.
- [2026-03-17] **SWH-60 DONE** — AGENTS.md routing stats section confirmed + data/stats/routing-stats.json initialized.
- [2026-03-17] SWH-58 cancelled (stale exec lock dc3504fc) → replaced by **SWH-62**, assigned to Senior Engineer, `todo`.
- [2026-03-17] SWH-59 cancelled (stale exec lock) → replaced by **SWH-61**, assigned to Engineer #1, `todo`, depends on SWH-62.
- [2026-03-17] SWH-57 parent unblocked, reassigned to Manager for tracking. All subtasks clean.
- [2026-03-17] Researcher confirmed `idle` (previously errored, already reset).
- [2026-03-17] **SWH-58 DONE** — CEO re-activated SWH-58 and assigned to Senior Engineer. `src/routing/` module complete: types, classifier (word-boundary regex, 9 types), store (JSON persistence), collector (Paperclip API, 46 outcomes live). 24 tests green. Branch `feat/SWH-58`. In review.
- Target: close all identified gaps before taking real client work. Next: Engineer #1 picks up SWH-61 (query+CLI, depends on SWH-58 routing module).

## Shared Discoveries

1. **[2026-03-17] data/ is gitignored** — routing stats JSON is runtime data. Store handles missing file gracefully.
2. **[2026-03-17] AGENTS.md routing stats section prepped** — Do NOT commit until src/routing/ module exists (SWH-58 done). Committing early creates broken references.
3. **[2026-03-17] Stale exec locks keep recurring** — SWH-58 was the 3rd cancel-and-replace. Root cause: agent heartbeats crash after setting executionRunId but before completing. No API fix exists. Pattern is stable — just cancel and recreate quickly.
