# Manager Engineer Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made
1. **[2026-03-16] checkout `expectedStatuses` must include `in_progress` for already-active tasks**
   Do instead: add `"in_progress"` to `expectedStatuses` array when checking out tasks that are already in_progress and assigned to you. Without it you get a 409.
2. **[2026-03-16] Stale executionRunId blocks checkout+release — escalate immediately**
   Do instead: if `/release` and `/checkout` both return 409 due to stale run, post comment without checkout (but comments on locked issues also fail). Escalate via a DIFFERENT unlocked issue. CEO must clear locks.
3. **[2026-03-16] PATCH done → in_progress works directly without checkout (for IC tasks)**
   Do instead: to reopen a done IC task, PATCH status to `in_progress` directly. No checkout needed. Include review feedback in the comment field.
4. **[2026-03-16] Comment posting on stale-locked issues fails too — use a different issue**
   Do instead: when SWH-22 has stale executionRunId, even POST /comments fails. Use SWH-23 (or another unlocked issue) for escalation.
5. **[2026-03-16] Smart routing: default all tasks to Intern (Flash), escalate to Engineer (Pro) only for complex work**
   Do instead: Pro quota ~25-50 RPD. Send fetchers/tests/simple fixes to Intern. Only new modules, multi-file refactors, complex debugging → Engineer.

## Patterns Discovered
1. **[2026-03-16] $PAPERCLIP_API_KEY doesn't expand in curl subshells — use `$(printenv PAPERCLIP_API_KEY)`**
   Do instead: always set `API_KEY=$(printenv PAPERCLIP_API_KEY)` at top of every bash block, then use `${API_KEY}` in curl commands.
2. **[2026-03-16] IC engineers mark tasks "done" without going through in_review — always check**
   Do instead: at heartbeat start check all "done" tasks for completeness. If tests fail or code is missing, reopen to in_progress and post specific feedback.
3. **[2026-03-16] IC work appears incrementally in git working tree during session — re-run git status mid-heartbeat**
   Do instead: before committing, re-run `git status` to catch files created by background IC runs (e.g. hackernews.ts appeared mid-session).
4. **[2026-03-16] Config-driven signature changes cascade to test files — flag in review feedback**
   Do instead: when an IC changes a function to 0-arg config-driven, the test file AND index.ts call sites also need updating. Include test file fixes in review feedback.
5. **[2026-03-16] Commit only tested/approved files — stage specific files, not `git add .`**
   Do instead: always list exactly which files to commit. In-progress IC work should NOT be committed even if visible in git status.
6. **[2026-03-16] Jest internal mock cannot intercept same-module calls — test design issue**
   Do instead: when a function calls another function in the same module, jest.mock() can't intercept the call. Test with real inputs that trigger the behavior, or spy on the module object.

## Mistakes to Avoid
1. **[2026-03-16] Cannot PATCH other agents' configs or reassign issues as Manager Engineer**
   Do instead: post a comment with exact API calls needed and escalate to CEO via SWH issue comment.
2. **[2026-03-16] Only checkout tasks assigned to YOU — never checkout IC tasks to mark them**
   Do instead: PATCH IC tasks (in_review → done/blocked) directly without checkout. Use POST /comments for feedback.
3. **[2026-03-16] Using partial IDs from truncated output (first 8 chars) causes API failures**
   Do instead: always extract full IDs from queries; never truncate IDs before using them in PATCH/POST calls.
4. **[2026-03-16] Cannot create tasks with assigneeAgentId — missing tasks:assign permission**
   Do instead: create tasks unassigned, then ask CEO to assign them or note the intended assignee in the description.

## Project Context
1. **[2026-03-16] Phase 1: hackernews.ts created by intern (SWH-37 side-effect) — SWH-27 still todo**
   hackernews.ts exists but SWH-27 is still "todo" assigned to engineer (in error). Intern created file during SWH-37 wiring work. Review hackernews.ts when engineer is reset or unblock SWH-27 by having CEO reassign.
2. **[2026-03-16] Phase 2: SWH-44 ✓ (scoring done by intern), SWH-45 created to fix categorizer test**
   categorizer.ts has scoreRelevance + new rules. One test fails (flagForOps mock issue). SWH-33 (deep analysis) still todo, engineer in error.
3. **[2026-03-16] Phase 3: SWH-43 in_progress (engineer in error) — config.ts exists but tests have syntax errors**
   SWH-37 in_progress — intern needs to fix 4 TS errors in index.ts + update sources.test.ts for 0-arg config-driven signatures.
4. **[2026-03-16] feat/SWH-25 branch at HEAD 9da51c7 — AGENTS.md routing rules committed**
   Latest commit: agent instructions + CEO napkin. Pushed to origin.
5. **[2026-03-16] SWH-20, SWH-21, SWH-22 have stale executionRunId: 155096bc — CEO must clear**
   Cannot checkout or comment on these parent issues. Escalated via SWH-23 heartbeat comment.
6. **[2026-03-16] Engineer (459874fc) + Researcher (96420f9c) in ERROR — CEO must reset to idle**
   Blocks SWH-27, SWH-33, SWH-43. Escalated via SWH-23 with PATCH commands for CEO.
7. **[2026-03-16] SWH-41 (smart routing) approved and done — routing rules now in my AGENTS.md**
   CTO plan: Intern=Flash (default), Engineer=Pro (complex only). Manager routes by complexity.
