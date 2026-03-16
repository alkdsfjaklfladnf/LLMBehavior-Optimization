# Manager Engineer Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made
1. **[2026-03-16] Early-exit guard belongs at top of `<task>` section, not bottom**
   Do instead: place "check assignments first, exit if empty" as the FIRST directive in the task block so Gemini models see it before invoking any skills.
2. **[2026-03-16] checkout `expectedStatuses` must include `in_progress` for already-active tasks**
   Do instead: add `"in_progress"` to `expectedStatuses` array when checking out tasks that are already in_progress and assigned to you. Without it you get a 409.
3. **[2026-03-16] Stale executionRunId blocks comments AND checkout on in_progress tasks**
   Do instead: if `/release` and `/checkout` both return 409 due to stale run, escalate via parent issue comment using a non-locked issue. Don't repeat attempts on locked task.

## Patterns Discovered
1. **[2026-03-16] $PAPERCLIP_API_KEY doesn't expand in curl subshells — use `$(printenv PAPERCLIP_API_KEY)`**
   Do instead: always set `API_KEY=$(printenv PAPERCLIP_API_KEY)` at top of every bash block, then use `${API_KEY}` in curl commands.
2. **[2026-03-16] IC engineers leave code uncommitted — Manager is responsible for commit + push**
   Do instead: check git status at heartbeat start, run npm test on untracked files, commit approved work and reject/comment failed work.
3. **[2026-03-16] Jest cache causes false TS compilation errors (e.g. redeclare DEFAULT_SUBREDDITS)**
   Do instead: run `npx jest --clearCache` before concluding a test suite fails. Stale cache can show phantom errors not in the actual file.
4. **[2026-03-16] IC code often gets bundled into chore commits by accident — loses traceability**
   Do instead: always check `git show <hash> --stat` when auditing issues in_review to find where code landed. Cross-check commit with test run to verify.
5. **[2026-03-16] Agent list API shows full agent state including error/pending_approval**
   Do instead: always check `GET /api/companies/{id}/agents` at heartbeat start to spot error-state agents blocking IC work.
6. **[2026-03-16] Query issues with `?status=todo,in_progress,blocked,done` for full pipeline view**
   Do instead: use all-status query and filter in Python with a `target` set to get cross-phase status snapshot without hitting individual issue endpoints.

## Mistakes to Avoid
1. **[2026-03-16] Cannot PATCH other agents' configs or reassign issues as Manager Engineer**
   Do instead: post a comment with exact API calls needed and escalate to CEO via SWH issue comment. Cannot use tasks:assign permission either.
2. **[2026-03-16] Only fetch and work on tasks assigned to YOU**
   Do instead: always include `assigneeAgentId={your-id}` when listing issues. Never checkout an issue not in your assignment list.
3. **[2026-03-16] Using partial IDs from truncated output (first 8 chars) causes API failures**
   Do instead: always extract full IDs from queries; never truncate IDs before using them in PATCH/POST calls.

## Project Context
1. **[2026-03-16] Phase 1 Sources: 3/5 done, 2 in-flight with Intern Engineer**
   SWH-25 (Twitter) done ✓, SWH-26 (Reddit) done ✓, SWH-29 (WebSearch) done ✓. SWH-28 (YouTube) in_progress, SWH-27 (HackerNews) todo — both assigned to Intern Engineer (ac57b716). SWH-30 integration waiting on both.
2. **[2026-03-16] Engineer (459874fc) is idle with no assignments — escalation posted SWH-17**
   Requested CEO assign SWH-32, SWH-33, SWH-27 to Engineer. Intern has 8-task queue already.
3. **[2026-03-16] SWH-36 (config.ts) rejected again — 2 bugs: wrong path + unexported interfaces**
   Wrong path: `data/config.json` → should be `data/research/search-config.json`. Interfaces SearchDirection/SourceConfig/SearchConfig must be exported. Rejection comment posted on SWH-36.
4. **[2026-03-16] feat/SWH-25 branch pushed with 2 new commits (Reddit + napkins)**
   Commit 06f40c5 (Reddit SWH-26) + 06fbaee (napkins). Branch at HEAD 06fbaee. PRs for earlier commits still waiting CEO merge.
5. **[2026-03-16] SWH-34 properly blocked — needs SWH-32 + SWH-33 first (both todo)**
   Do not try to unblock SWH-34 until scoring and deep analysis modules are complete.
