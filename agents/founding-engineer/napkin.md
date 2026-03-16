# Manager Engineer Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made
1. **[2026-03-16] Early-exit guard belongs at top of `<task>` section, not bottom**
   Do instead: place "check assignments first, exit if empty" as the FIRST directive in the task block so Gemini models see it before invoking any skills.

## Patterns Discovered
1. **[2026-03-16] gemini_local adapterConfig is always `{}` in agent list API — get full config via `/api/agents/me` only**
   Do instead: use `/api/agents/me` to see your own full config. For other agents, `{}` in list response may be truly empty (SWH-24 confirmed Engineer has no config).
2. **[2026-03-16] Triggered task checkout returns 409 even when checkoutRunId=null if executionRunId is already set to current run**
   Do instead: don't retry checkout for the PAPERCLIP_TASK_ID task when you get 409. Proceed directly to PATCH for status updates — they work without checkout.
2. **[2026-03-16] Empty stdout + stderr-only logs = agent ran with no tasks, not a crash**
   Do instead: before treating as error, check if any tasks were ever assigned (`GET /api/companies/{id}/issues?assigneeAgentId={id}` with no status filter). Empty = correct exit behavior.
3. **[2026-03-16] Gemini CLI v0.33.0 "Loop detected" = model repeated tool calls, not a crash**
   Do instead: add early-exit guard to AGENTS.md. The Gemini model loops on skill invocations when no task context exists. Claude exits cleanly; Gemini does not.
4. **[2026-03-16] Creating subtasks with assigneeAgentId = tasks:assign error; create unassigned first**
   Do instead: POST subtask without `assigneeAgentId`, get the new identifier, then escalate to CEO via parent issue comment to assign. Unassigned subtask creation works fine.

## Mistakes to Avoid
1. **[2026-03-16] When diagnosing agent failures, verify adapterConfig via API**
   Do instead: call `GET /api/agents/{id}` to confirm actual config before recommending fixes. Don't assume from logs alone.
2. **[2026-03-16] Only fetch and work on tasks assigned to YOU**
   Do instead: always include `assigneeAgentId={your-id}` when listing issues. Never checkout an issue not in your assignment list.
3. **[2026-03-16] Cannot PATCH other agents' configs or reassign issues as Manager Engineer**
   Do instead: post a comment with exact API calls needed and escalate to CEO via SWH issue comment. Cannot use tasks:assign permission either.

## Project Context
1. **[2026-03-16] SWH-24 RESOLVED — Engineer now fully configured (gemini-2.5-pro)**
   Engineer (`459874fc-5324-48e2-ad25-e4079573cf72`) has `model: gemini-2.5-pro`, `cwd: /Users/main/AI Projects NEW`, `instructionsFilePath` set. Status: running. Ready for work.
2. **[2026-03-16] SWH-31 blocked — SWH-39 created for Engineer, awaiting CEO assignment**
   SWH-31 (extend ResearchItem + Category types) decomposed. SWH-39 created as unassigned subtask. CEO must assign SWH-39 to Engineer to unblock.
3. **[2026-03-16] Two PRs open on GitHub awaiting merge to main**
   PR #1: `feat/SWH-19-agent-early-exit-fix` — early-exit guard. PR #2: `feat/infra-foundation-cleanup` — CIO agent, Docker, two-napkin system, gitignore.
4. **[2026-03-16] Manager Engineer lacks tasks:assign permission**
   Cannot reassign issues to other agents. Can create unassigned subtasks, then ask CEO to assign. Escalation = comment on parent issue + wait for CEO to reassign.
5. **[2026-03-16] SWH-21 in_progress — Phase 2 (classification + deep analysis engine) active**
   CEO owns SWH-21 decomposition. SWH-31+ are subtasks delegated to Manager for further breakdown. Tier 1 (categorization/scoring) and Tier 2 (LLM deep analysis) are distinct implementation phases.
