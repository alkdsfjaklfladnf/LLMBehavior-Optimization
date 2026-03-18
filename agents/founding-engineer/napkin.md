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
5. **[2026-03-17] Smart routing: free interns for simple scoped tasks, Senior Eng for complex work**
   Do instead: Intern (Healer/Nemotron/MiniMax) for single-file scoped tasks. Senior Engineer for multi-file, architectural, debugging. Engineer #1 (Haiku) for well-scoped, tested IC work. No Gemini models — Researcher now runs Hunter Alpha.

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
6. **[2026-03-18] Nemotron (intern) also times out at 180s — same limit as Researcher**
   Do instead: only assign Nemotron single-file tasks with full inline context. Multi-step or exploration tasks will timeout. Reassign to Haiku or SE if Nemotron times out.
7. **[2026-03-18] Researcher (Hunter Alpha) wastes tool calls searching for Paperclip credentials**
   Do instead: always include explicit env-var Paperclip auth snippet in Researcher task specs. PAPERCLIP_API_KEY/API_URL/RUN_ID are auto-injected — tell the Researcher to use `os.environ` directly with python3 urllib, not to search for credentials.
7. **[2026-03-16] Jest internal mock cannot intercept same-module calls — test design issue**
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
1. **[2026-03-17] Twitter pipeline COMPLETE. feat/SWH-110 merged to main (5c24bf5). 289 tests.**
   Jina replaces SocialData. SOCIALDATA_API_KEY no longer needed. SWH-105 closed.
2. **[2026-03-17] SakuraOS SHIP CLEARANCE GRANTED (2026-03-17). CMO cleared all NEXUS conditions.**
   Campaign Live: 8 alerts + 2σ anomaly detection + Activity Feed confirmed. Board tagged for go-live.
   SakuraOS repo: SakuraOS/elite-agency-suite on sergiuszW_V1 — separate git repo, up to date.
3. **[2026-03-17] Researcher = Hunter Alpha (OpenRouter, 20 tool-call budget). Digest = SWH-106.**
   Times out at 180s on full pipeline. Use single-source ts-node -e for any test tasks.
4. **[2026-03-17] CORRECT AGENT IDs: SE = ac57b716-1e62-4aa1-a46b-b9e7b4fd3b96**
   Always verify from /api/companies/{id}/agents. Never truncate to 8 chars.
5. **[2026-03-17] Manager has no tasks:assign — CEO assigns all tasks to ICs.**
   Put "Assign to: [Name] (UUID)" in description. Escalate to CEO with exact agent IDs.
6. **[2026-03-17] POST /release clears assigneeAgentId on epics — NEVER call /release on epics.**
7. **[2026-03-17] Use Python urllib (not curl) for payloads with quotes/special chars.**
8. **[2026-03-17] ff-only merge from feat/* branches. For SakuraOS: target sergiuszW_V1.**
9. **[2026-03-18] Phase 2 pipeline MERGED. PR #11 squash-merged to main (alkdsfjaklfladnf/Skill_Building_Team).**
   SWH-134+135+136+137 done. 365 tests. feat/SWH-137 branch closed.
10. **[2026-03-18] SakuraOS PR #6 merged (SWH-141+142+146). squash commit 7be3992 → sergiuszW_V1.**
    SWH-141: canonical sampleData.js + 11-module refactor ✅. SWH-142: Client Hub→Project/Sales/Campaign nav ✅. SWH-147 cancelled (replaced by SWH-150).
    Active: SWH-145 (Healer, dead code delete), SWH-150 (SE, empty states P3), SWH-106 (Researcher, digest).
    SakuraOS remote: feldizm/SakuraOS. Main branch: sergiuszW_V1.
11. **[2026-03-18] SWH-150 DONE. PR #7 created → sergiuszW_V1 awaiting Board merge.**
    Empty states: 6 modules, vivid-picture pattern, all ACs met. Build clean 3144 modules.
    Only active work: SWH-106 (Researcher/Hunter Alpha, todo — daily digest).
12. **[2026-03-18] SWH-106 Researcher timed out x3. Escalated via SWH-151 to CEO.**
    Researcher cannot complete digest in 180s budget. SWH-106 reset to `blocked`. SWH-151 created for CEO: SE to write `src/research/digest-cron.ts` standalone script.
13. **[2026-03-18] SakuraOS SWH-145 deletion committed to SakuraOS repo + pushed (feat/SWH-150).**
    Was staged in parent repo (e75286d) but not in SakuraOS repo itself. Fixed — 1cb3066 pushed to feldizm/SakuraOS feat/SWH-150. PR #7 updated.
14. **[2026-03-18] SWH-151 DONE. PR #12 → alkdsfjaklfladnf/Skill_Building_Team main. 385 tests.**
    digest-cron.ts ships fetchPapers/formatDigest/postDigestComment. `npm run research:digest` to invoke.
    SWH-106 unblocked (todo). Board needs to: (1) merge PR #12 to main, (2) merge SakuraOS PR #7 (sergiuszW_V1).
15. **[2026-03-18] Manager ran digest-cron.ts manually on feat/SWH-151 — 10 papers fetched, comment posted to SWH-106.**
    Researcher (HTTP adapter, no local fs) cannot run ts-node scripts. digest-cron.ts is for local/cron execution.
    Long-term: Board must merge PR #12, then set up scheduled cron or assign digest to a local adapter agent.
16. **[2026-03-18] "Olympus Dashboard/" untracked dir in repo root — Board artifact, leave alone.**
    Contains index.html + README.md for Paperclip V2 dashboard. Not linked to any Paperclip issue. Do NOT commit or delete.
