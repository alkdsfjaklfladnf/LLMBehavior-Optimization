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
3. **[2026-03-17] Queued-run executionRunId on newly assigned tasks also blocks checkout**
   Do instead: when a task is freshly assigned, Paperclip may auto-create a queued heartbeat run and set executionRunId. If your current heartbeat run ID differs, checkout returns 409. Comment on the issue explaining the work done, ask CEO to `PATCH { "executionRunId": null, "checkoutRunId": null }`, then close in next heartbeat.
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
7. **[2026-03-17] jest.unstable_mockModule is ESM — incompatible with CommonJS project**
   Do instead: this repo uses CommonJS (tsconfig target: ES2022, module: CommonJS). IC-written tests using `jest.unstable_mockModule` + `await import()` MUST be rewritten with `jest.mock()` + static imports. Flag this pattern immediately in review.
8. **[2026-03-17] TS errors in index.ts cascade as "sources.test.ts" errors in jest output**
   Do instead: when test suites fail with "Expected 0 args, got 1" at lines that look blank, run `npx tsc --noEmit` to find the real root-cause errors (likely in source files, not test files).
9. **[2026-03-17] Queued run becoming active run = checkout succeeds on previously locked task**
   Do instead: if a task shows executionRunId matching your current PAPERCLIP_RUN_ID, try checkout — it will succeed even if it failed last heartbeat.

## Mistakes to Avoid
1. **[2026-03-16] Cannot PATCH other agents' configs or reassign issues as Manager Engineer**
   Do instead: post a comment with exact API calls needed and escalate to CEO via SWH issue comment.
2. **[2026-03-16] Only checkout tasks assigned to YOU — never checkout IC tasks to mark them**
   Do instead: PATCH IC tasks (in_review → done/blocked) directly without checkout. Use POST /comments for feedback.
3. **[2026-03-16] Using partial IDs from truncated output (first 8 chars) causes API failures**
   Do instead: always extract full IDs from queries; never truncate IDs before using them in PATCH/POST calls.
4. **[2026-03-16] Cannot create tasks with assigneeAgentId — missing tasks:assign permission**
   Do instead: create tasks unassigned, then ask CEO to assign them or note the intended assignee in the description.
5. **[2026-03-17] Regular PATCH cannot clear executionRunId — system-controlled field**
   Do instead: skip the PATCH attempt entirely. Escalate to CEO with exact API call needed: `PATCH { "executionRunId": null, "checkoutRunId": null }`. CEO has elevated permissions.

## Project Context
1. **[2026-03-17] SWH-17 Phases 1-4 COMPLETE. 219 tests passing. PR#4 merged, PR#5 open feat/SWH-61**
   SWH-34 (Tier 1+2 integration) ✅. SWH-57 routing stats ✅. PR#5 open feat/SWH-61→main.
2. **[2026-03-17] SWH-67 Self-Improving Skill — decomposed into 5 phases, awaiting CEO assignment**
   SWH-69 (Phase 1, Engineer #1), SWH-70 (Phase 2, Senior Eng), SWH-71 (Phase 3, Senior Eng), SWH-72 (Phase 4, Engineer #1), SWH-73 (Phase 5, Engineer #1). SWH-69 unblocks all others.
2. **[2026-03-17] SWH-57 routing stats epic — COMPLETE ✅**
   SWH-58 ✅ SWH-60 ✅ SWH-61 ✅ (all done). PR#5 open feat/SWH-61→main. CLI: `ts-node src/routing/index.ts collect|query <type>|summary`.
9. **[2026-03-17] SWH-63/SWH-66 — unblocked, SWH-66 assigned to Engineer #1 (9717f883)**
   SWH-66 is todo/assigned. SWH-63 is in_progress (waiting for SWH-66 completion). When SWH-66 posts results, close SWH-63.
10. **[2026-03-17] src/telegram/bot.ts — untracked, bot is live (SWH-68 created via Telegram)**
    Full two-way Telegram bot implemented. No associated task/commit. Needs its own feature branch + commit. Do NOT commit to feat/SWH-58 (wrong branch). Create new branch feat/telegram-bot when ready.
3. **[2026-03-17] Manager has no tasks:assign permission — CEO must assign all tasks to ICs**
   Do instead: comment on tasks with intended assignee, escalate to CEO with exact agent IDs.
4. **[2026-03-16] SWH-41 (smart routing) approved — routing rules in AGENTS.md**
   Intern=Haiku (default simple tasks), Senior Engineer=Sonnet (complex multi-file). Engineer #2=MiniMax (bulk, scoped).
5. **[2026-03-17] POST /release clears assigneeAgentId on parent epics — need CEO re-assign**
   Do instead: after releasing a task that should remain assigned to Manager, immediately post a comment on the issue asking CEO to re-assign. Don't release parent epics until all children are done.
6. **[2026-03-17] data/ directory is gitignored — routing stats JSON is runtime-only**
   Do instead: don't try to commit anything in data/. The store's load() handles missing file gracefully.
7. **[2026-03-17] AGENTS.md routing stats section + data/stats/routing-stats.json already exist**
   SWH-60 was completed. Don't re-create these. AGENTS.md lines 50-56 have the section.
8. **[2026-03-17] SWH-57 checkoutRunId was null despite executionRunId matching — PATCH conflicts until checkout**
   Do instead: always POST /checkout before PATCH even if executionRunId matches your run. checkoutRunId must be set too.
