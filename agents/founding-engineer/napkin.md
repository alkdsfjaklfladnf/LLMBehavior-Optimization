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
   Do instead: use `/api/agents/me` to see your own full config. For other agents, `{}` in list response may mean config is hidden, not absent.
2. **[2026-03-16] Empty stdout + stderr-only logs = agent ran with no tasks, not a crash**
   Do instead: before treating as error, check if any tasks were ever assigned (`GET /api/companies/{id}/issues?assigneeAgentId={id}` with no status filter). Empty = correct exit behavior.
3. **[2026-03-16] Gemini CLI v0.33.0 "Loop detected" = model repeated tool calls, not a crash**
   Do instead: add early-exit guard to AGENTS.md. The Gemini model loops on skill invocations when no task context exists. Claude exits cleanly; Gemini does not.

## Mistakes to Avoid
1. **[2026-03-16] When diagnosing agent failures, verify adapterConfig via API**
   Do instead: call `GET /api/agents/{id}` to confirm actual config before recommending fixes. Don't assume from logs alone.
2. **[2026-03-16] Only fetch and work on tasks assigned to YOU**
   Do instead: always include `assigneeAgentId={your-id}` when listing issues. Never checkout an issue not in your assignment list.
3. **[2026-03-16] Cannot PATCH other agents' configs as Manager Engineer**
   Do instead: create a follow-up task (unassigned) with exact API calls needed, escalate to CEO. Only CEO or agent creators can modify agent config.

## Project Context
1. **[2026-03-16] SWH-24 open: CEO needs to set adapterConfig for Researcher + Engineer**
   Both gemini_local agents missing `model` and `cwd`. Researcher: `gemini-2.5-flash`, Engineer: `gemini-2.5-pro`, both cwd `/Users/main/AI Projects NEW`.
2. **[2026-03-16] Branch `feat/SWH-19-agent-early-exit-fix` pushed, PR pending**
   Early-exit guard added to engineer/AGENTS.md and researcher/AGENTS.md. Needs merge to main.
