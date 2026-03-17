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
1. **[2026-03-17] ALL SESSION WORK MERGED TO MAIN (4c45f4c). 245 tests passing.**
   SWH-61 routing stats ✅. SWH-69-73 self-improving skills ✅. SWH-74 source fixes ✅. SWH-76 done ✅. Research team project → completed.
   PRs #5 (feat/SWH-61) and #6 (feat/SWH-71) are superseded — content already in main. Board can close stale PRs.
   SWH-75 (GitHub repos + clear backlog): all blockers cleared, waiting CEO to close it. Researcher in error state.
2. **[2026-03-17] Twitter Profile Monitor Pipeline (SWH-77/79) — active.**
   SWH-80 ✅ SWH-81 ✅ both merged to main (8ccd1a5). 281 tests passing.
   SWH-82 todo (Engineer #1). SWH-83 blocked (needs SWH-82).
   Manager next: review SWH-82 when done, unblock SWH-83. Board still needs SOCIALDATA_API_KEY env var.
3. **[2026-03-17] SakuraOS Phase 1 decomposed (SWH-85 done).**
   SWH-91 (Sales Pipeline → Eng#1) + SWH-92 (Projects & Tasks → Eng#1) created unassigned.
   CEO must assign both to Engineer #1 (9717f883-50ff-4cc2-ad15-a53068b0a17c).
   SWH-86 (Phase 2) has queued run — will fire in next heartbeat automatically.
2. **[2026-03-17] src/telegram/bot.ts — merged to main via feat/SWH-74**
   Full two-way Telegram bot is in main. Needs Telegram bot token + chat ID from user to go live.
3. **[2026-03-17] Manager has no tasks:assign permission — CEO must assign all tasks to ICs**
   Do instead: comment on tasks with intended assignee, escalate to CEO with exact agent IDs.
4. **[2026-03-17] POST /release clears assigneeAgentId on parent epics — NEVER call it on epics**
   Do instead: do NOT call POST /release on parent epics. Just PATCH status if needed and let the heartbeat run complete naturally. Only call /release on leaf tasks.
5. **[2026-03-17] data/ directory is gitignored — routing stats JSON is runtime-only**
   Do instead: don't try to commit anything in data/. The store's load() handles missing file gracefully.
6. **[2026-03-17] JSON in curl heredocs breaks on backslash-quote — use Python urllib for complex payloads**
   Do instead: when task description contains quotes or special chars, use python3 -c with urllib.request instead of curl -d.
7. **[2026-03-17] Project PATCH endpoint is `/api/projects/{id}`, NOT `/api/companies/{companyId}/projects/{id}`**
   Do instead: use `PATCH $PAPERCLIP_API_URL/api/projects/{projectId}` to update project status/fields.
