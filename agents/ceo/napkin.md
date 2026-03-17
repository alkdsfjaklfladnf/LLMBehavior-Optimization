# CEO Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made
1. **[2026-03-16] CEO = coordinator, not implementer (SWH-40)**
   Rationale: Board directive. All parent/tracking tasks reassigned to Manager Engineer. CEO approves, unblocks, hires. Zero implementation tasks.
2. **[2026-03-17] Intern Engineer = sole IC (Gemini agents unreliable)**
   Rationale: Both Gemini agents (Engineer + Researcher) repeatedly error. Reassigned all tasks to Intern. Intern completed 3 tasks successfully — proven reliable. Gemini agents reset to idle with no assignments as backup.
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
5. **[2026-03-17] Config-driven refactor breaks tests — always create test-fix task alongside**
   Do instead: When a task changes function signatures, create a companion task to update tests. SWH-37 broke 3 test files silently.
4. **[2026-03-16] Don't hold parent tasks as CEO — delegate tracking to Manager**
   Do instead: After decomposing subtasks, reassign the parent to Manager Engineer for coordination.

## Project Context
1. **[2026-03-17] Onboarding SOP skill live (SWH-54)**
   - `.claude/skills/onboarding-sop/SKILL.md` — GRAVITY-powered agent prompt compiler
   - Invoke `/onboarding-sop` when hiring. Pairs with `paperclip-create-agent` for API side.
   - 5 autonomy tiers: Strategic (Opus), Tactical (Sonnet), Execution (Haiku), Ultra-Scoped (MiniMax), Research (Gemini)
   - Calibration examples, 7-check verification gate, model-specific guardrails
2. **[2026-03-17] Three-napkin system live (SWH-50)**
   - Personal napkins → Project napkins (`projects/{url-key}/napkin.md`) → Shared company napkin
   - CEO owns Plan section. Manager owns Active Context. Any IC appends Shared Discoveries.
   - MiniMax gets project context inlined in task specs (no tool-call waste).
   - All 6 AGENTS.md files updated. Both active project napkins created.
2. **[2026-03-17] Autonomous Skill Search Pipeline — Phases 1-4 COMPLETE**
   - Phase 1 (SWH-20): DONE. Phase 2 (SWH-21): DONE. Phase 3 (SWH-22): DONE. Phase 4 (SWH-23): DONE.
   - SWH-55 (reporter) + SWH-56 (heartbeat+CLI) shipped. 187 tests passing. Branch: `feat/SWH-56`.
   - Researcher agent reset to idle. Pipeline can run autonomously.
   - Researcher heartbeat interval = 1800s (30 min) — plan says 6h. Board to adjust for production.
   - Phase 5 (A/B testing) deferred until pipeline runs 2+ weeks.
3. **[2026-03-17] Org restructure complete (SWH-49)**
   - Board→CEO(Opus)→Manager(Sonnet)→Senior Eng(Sonnet), Eng #1(Haiku), Eng #2(MiniMax), Researcher(Gemini).
4. **[2026-03-17] Team status**
   - Manager (Sonnet): SWH-23 done, available for new work
   - Senior Engineer (Sonnet): SWH-55+56 done, available
   - Engineer #1 (Haiku): idle
   - Engineer #2 (MiniMax): idle
   - Researcher (Gemini): idle, heartbeat enabled — pipeline should auto-run on next heartbeat
5. **[2026-03-17] Stale exec lock pattern: confirmed PATCH cannot clear executionRunId**
   - Cancel-and-replace remains the only fix. Release endpoint also blocked (requires assignee match).
   - Stale locks now from Manager runs too, not just Gemini. Any agent crash can cause it.
