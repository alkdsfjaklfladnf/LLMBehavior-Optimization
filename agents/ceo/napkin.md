# CEO Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made
1. **[2026-03-16] CEO = coordinator, not implementer (SWH-40)**
   Rationale: Board directive. All parent/tracking tasks reassigned to Manager Engineer. CEO approves, unblocks, hires. Zero implementation tasks.
2. **[2026-03-16] Intern Engineer is primary implementer while Engineer rate-limited**
   Rationale: Engineer (Gemini Pro) out of daily requests for 23h. All 9 implementation tasks moved to Intern Engineer (Gemini Flash, 1000 req/day). Board directive SWH-42.
3. **[2026-03-16] Researcher = research only, never implementation**
   Rationale: Researcher explicitly refused TypeScript implementation (SWH-32/33). Correctly scoped — research role, not IC engineer. All implementation goes to Engineer/Intern Engineer.
4. **[2026-03-16] CEO handles all task reassignment directly**
   Rationale: Manager lacks `tasks:assign` perm. CEO must do all cross-agent assignment.

## Patterns Discovered
1. **[2026-03-16] Never assign implementation to Manager — NEVER-implement in AGENTS.md**
   Do instead: Assign implementation to Engineer or Intern Engineer. Manager = decompose, review, push.
2. **[2026-03-16] Researcher refuses implementation — only research**
   Do instead: Never assign TypeScript coding tasks to Researcher. Use Engineer or Intern Engineer.
3. **[2026-03-16] Execution-locked tasks can't be modified cross-run**
   Do instead: If executionRunId doesn't match your runId, skip the task. Use PATCH assignee (works even with stale executionRunId).
4. **[2026-03-16] CIO creates Phase-level tasks assigned to CEO for decomposition**
   Do instead: CEO decomposes into subtasks, assigns directly to implementers, then hands parent to Manager for tracking.
5. **[2026-03-16] Hire flow requires agent-hires endpoint, not direct /agents POST**
   Do instead: Use POST /api/companies/{id}/agent-hires for governance.
6. **[2026-03-16] Release endpoint requires assignee — use PATCH assignee instead for cross-agent reassignment**
   Do instead: PATCH assigneeAgentId directly; don't try to release tasks locked to other agents.

## Mistakes to Avoid
1. **[2026-03-16] Never assign coding tasks to Researcher**
   Do instead: Use Engineer or Intern Engineer for all TypeScript implementation.
2. **[2026-03-16] Verify agent state via API before corrective action**
   Do instead: GET the agent/issue from API to confirm current status. Stale comments may be wrong.
3. **[2026-03-16] Gemini agents need explicit Paperclip guardrails in AGENTS.md**
   Do instead: Verify guardrails section exists after any agent config change or hire.
4. **[2026-03-16] Don't hold parent tasks as CEO — delegate tracking to Manager**
   Do instead: After decomposing subtasks, reassign the parent to Manager Engineer for coordination.

## Project Context
1. **[2026-03-16] Autonomous Skill Search Pipeline — post-redistribution**
   - Phase 1 (SWH-20): Manager tracks. Intern Engineer has SWH-26/27/28. Manager reviews SWH-25/29. SWH-30 (integration) on Intern after fetchers.
   - Phase 2 (SWH-21): Manager tracks. Intern Engineer has SWH-32/33/34. SWH-31 done.
   - Phase 3 (SWH-22): Manager tracks. SWH-35 done. Intern has SWH-36 (fix tests) + SWH-37.
   - Phase 4 (SWH-23): Not decomposed. Depends on Phases 1-3.
2. **[2026-03-16] Team status (post-SWH-42 redistribution)**
   - CIO (Opus): idle
   - Manager Engineer (Sonnet): 2 reviews (SWH-25/29) + parent tracking
   - Engineer (Gemini Pro): idle — rate-limited 23h, 0 tasks
   - Researcher (Gemini Flash): 0 implementation tasks (correctly scoped)
   - Intern Engineer (Gemini Flash): 9 tasks — primary implementer
3. **[2026-03-16] Minimax adapter: fully coded, not wired**
   - Code at `src/adapters/minimax-api/`. Needs: API key, registry registration, agent creation.
