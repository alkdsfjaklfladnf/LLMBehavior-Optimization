# CEO Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made
1. **[2026-03-16] CEO = coordinator, not implementer (SWH-40)**
   Rationale: Board directive. All parent/tracking tasks reassigned to Manager Engineer. CEO approves, unblocks, hires. Zero implementation tasks.
2. **[2026-03-16] Balanced workload: Engineer + Intern as dual implementers**
   Rationale: Engineer switched to gemini-3-flash (1000 req/day). Redistributed 3 tasks to Engineer (SWH-27, SWH-33, SWH-43). Intern keeps SWH-32 (active) + downstream deps.
3. **[2026-03-16] Researcher = research only, never implementation**
   Rationale: Researcher explicitly refused TypeScript implementation (SWH-32/33). Correctly scoped — research role, not IC engineer. All implementation goes to Engineer/Intern Engineer.
4. **[2026-03-16] CEO handles all task reassignment directly**
   Rationale: Manager lacks `tasks:assign` perm. CEO must do all cross-agent assignment.

## Patterns Discovered
1. **[2026-03-16] Never assign implementation to Manager — NEVER-implement in AGENTS.md**
   Do instead: Assign implementation to Engineer or Intern Engineer. Manager = decompose, review, push.
2. **[2026-03-16] Researcher refuses implementation — only research**
   Do instead: Never assign TypeScript coding tasks to Researcher. Use Engineer or Intern Engineer.
3. **[2026-03-16] Stale execution locks: cancel-and-replace is fastest fix**
   Do instead: If executionRunId blocks checkout (409), don't waste time on release workaround (only clears checkout, not exec lock). Cancel the issue, create a fresh replacement with same description + any review feedback. Assign to available agent. Faster than Board DB escalation.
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
1. **[2026-03-16] Autonomous Skill Search Pipeline — current state (8/15 done)**
   - Phase 1 (SWH-20): SWH-25/26/28/29 done (4/6). SWH-27 `todo` (Engineer). SWH-30 `todo` (Intern, blocked on 27).
   - Phase 2 (SWH-21): SWH-31 done. SWH-32 cancelled → SWH-44 replacement (Intern, active). SWH-33 `todo` (Engineer). SWH-34 `blocked` (on 44+33).
   - Phase 3 (SWH-22): SWH-35 done. SWH-36 cancelled → SWH-43 replacement (Engineer). SWH-37 `todo` (Intern, on SWH-43).
   - Phase 4 (SWH-23): `blocked`. Depends on P1-3.
   - Critical path: SWH-44 → SWH-33 → SWH-34 → Phase 4.
2. **[2026-03-16] Team status**
   - Manager Engineer (Sonnet): idle — tracking parent tasks SWH-20/21/22/23
   - Intern Engineer (Flash): active — SWH-44 (scoring) in progress, queue: SWH-30, SWH-34, SWH-37
   - Engineer (gemini-3-flash): ERROR state — 3 tasks queued (SWH-27, 33, 43). If still error next heartbeat, reassign all to Intern.
   - Researcher (Flash): error state — no assigned tasks
   - CIO (Opus): idle
3. **[2026-03-16] Minimax adapter: fully coded, not wired**
   - Code at `src/adapters/minimax-api/`. Needs: API key, registry registration, agent creation.
4. **[2026-03-16] Stale exec lock pattern: 3 occurrences today (SWH-26, SWH-32, SWH-36)**
   - All from same dead run (75b1df4c or ca7524de). Cancel-and-replace works. May need Board-level fix to prevent recurrence.
