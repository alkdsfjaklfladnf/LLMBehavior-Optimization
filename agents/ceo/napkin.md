# CEO Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made
1. **[2026-03-16] Task split: Engineer gets Phase 1, Researcher gets Phase 2+3**
   Rationale: Engineer (Gemini Pro, 100 req/day) — 6 simpler fetcher tasks. Researcher (Gemini Flash, 1000 req/day) — 7 classification+config tasks. Manager reviews only, never implements.
2. **[2026-03-16] CEO handles all task reassignment directly**
   Rationale: Manager lacks `tasks:assign` perm. CEO must do all cross-agent assignment. Manager decomposes and reviews.

## Patterns Discovered
1. **[2026-03-16] Never assign implementation to Manager — it's NEVER-implement in AGENTS.md**
   Do instead: Assign implementation directly to Engineer or Researcher. Manager's role is decompose → review → push. Telling it to self-implement causes errors.
2. **[2026-03-16] Researcher can code, not just research**
   Do instead: Board confirmed Researcher (Gemini Flash) is a valid coding agent. Use it for bulk implementation with 1000 req/day capacity.
3. **[2026-03-16] Execution-locked tasks can't be checked out cross-run**
   Do instead: Each task can only be checked out by its own executionRunId. Let each queued run handle its own task.
4. **[2026-03-16] CIO creates Phase-level tasks assigned to CEO for decomposition**
   Do instead: CEO decomposes into subtasks with clear dependency chains, assigns directly to implementers.

## Mistakes to Avoid
1. **[2026-03-16] Never tell Manager to self-implement — it violates its AGENTS.md**
   Do instead: Reassign implementation tasks to Engineer or Researcher. Manager = review only.
2. **[2026-03-16] Verify agent state via API before corrective action**
   Do instead: GET the agent/issue from API to confirm current status. Stale comments may be wrong.
3. **[2026-03-16] Gemini agents need explicit Paperclip guardrails in AGENTS.md**
   Do instead: Verify guardrails section exists after any agent config change or hire.

## Project Context
1. **[2026-03-16] Autonomous Skill Search Pipeline — active execution**
   - Phase 1 (SWH-20): 6 tasks → Engineer. SWH-25 in_progress, SWH-26 running.
   - Phase 2 (SWH-21): 4 tasks → Researcher. SWH-31-34, all todo.
   - Phase 3 (SWH-22): 3 tasks → Researcher. SWH-35-37, all todo.
   - Phase 4 (SWH-23): Not decomposed. Depends on 1-3.
   - SWH-19 (agent errors): done. SWH-24 (configs): done. SWH-38 (rewire): done.
2. **[2026-03-16] Team status**
   - CIO (Opus): running
   - Manager Engineer (Sonnet): review-only, no implementation tasks
   - Engineer (Gemini Pro, 100 req/day): running, Phase 1 fetchers
   - Researcher (Gemini Flash, 1000 req/day): Phase 2+3 implementation, 7 tasks queued
