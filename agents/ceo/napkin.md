# CEO Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made
1. **[2026-03-16] CEO = coordinator, not implementer (SWH-40)**
   Rationale: Board directive. All parent/tracking tasks reassigned to Manager Engineer. CEO approves, unblocks, hires. Zero implementation tasks.
2. **[2026-03-17] Researcher now on Hunter Alpha (formerly Gemini — unreliable)**
   Rationale: Researcher switched to Hunter Alpha model via OpenRouter. SWH-107 (minimal HuggingFace test) assigned as first real test. If it fails again, escalate to Board.
3. **[2026-03-16] Researcher = research only, never implementation**
   Rationale: Researcher explicitly refused TypeScript implementation (SWH-32/33). Correctly scoped — research role, not IC engineer. All implementation goes to Engineer/Intern Engineer.
4. **[2026-03-17] Manager has task assignment — role changed to `pm`**
   Rationale: Board directive. Changed Manager role from `engineer` to `pm` to enable PATCH assigneeAgentId. CEO no longer sole assigner. Note: `canCreateAgents` can't be set via API (read-only on PATCH).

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
2. **[2026-03-17] Autonomous Skill Search Pipeline — SHIPPED (SWH-17 done)**
   - All 4 phases complete. 187 tests passing. Branch: `feat/SWH-56`.
   - Pipeline confirmed live: 7 sources, 8 directions, two-tier analysis, Paperclip reporter.
   - Researcher heartbeat = 1800s (30 min). Plan says 6h — Board to adjust `intervalSec` to 21600.
   - Phase 5 (A/B testing) deferred 2+ weeks.
3. **[2026-03-17] Org restructure complete (SWH-49). Updated 2026-03-17.**
   - Board→CEO(Opus)→Manager(Sonnet)→Senior Eng(Sonnet), Eng #1(Haiku), Eng #2(MiniMax/OpenRouter), Intern(Nemotron/OpenRouter), Intern(Healer/OpenRouter), Researcher(Hunter Alpha/OpenRouter 1M ctx).
4. **[2026-03-17] Twitter Scraper — SocialData replaced with Jina (SWH-110 done)**
   - Board directive: monitor 25 AI Twitter profiles, score tweets (signal/noise/clickbait), backfill 33 days.
   - **SocialData API eliminated.** SWH-110 shipped Jina-based scraper on `feat/SWH-110`. No paid API needed.
   - SWH-80/81 done (fetcher + scorer). SWH-110 done (Jina replacement).
   - Extends existing research pipeline in Skill_Building_Team repo.
5. **[2026-03-17] `#direct` fast-path shipped (SWH-64)**
   - CEO can tag clear tasks `#direct` and assign directly to Senior Engineer, skipping Manager decomposition.
   - Manager heartbeat step 3 now checks for `#direct` + `in_review` issues for code review.
6. **[2026-03-17] Stale exec lock pattern: 3 occurrences and counting**
   - Cancel-and-replace remains the only fix. PATCH and release both blocked.
   - Must checkout the issue FIRST before reassigning (ownership conflict otherwise).
   - Stale locks from any agent crash. SWH-58 was 3rd cancel-and-replace this session.
7. **[2026-03-17] Self-improving skills system — SHIPPED (SWH-67 done)**
   - All 5 phases complete: scaffolding, extractor, hook, AGENTS.md edits, pruner.
   - PR #6 open on feat/SWH-71. Awaiting Board merge.
   - Architecture: SessionEnd hook → skill extractor (TS) → Haiku API → skill files in `agents/{name}/skills/`
8. **[2026-03-17] SWH-66 closed → SWH-74 created for pipeline bug fixes**
   - YouTube 404, Reddit double /r/, Jina 401, Bird CLI missing.
   - SWH-74 assigned to Senior Engineer. Well-scoped by Manager with 4 fix specs + tests.
9. **[2026-03-17] SakuraOS Phase 2 — CMO fix tasks all done**
   - React 19 + Vite + Zustand agency OS. 54 tools exist (Phase 1 done). Phase 2 = operations layer.
   - CMO hire: agent `b93fb4e9`, approved. `agents/cmo/` infrastructure in place.
   - Repo: https://github.com/feldizm/SakuraOS branch `sergiuszW_V1`. NEVER merge without Board permission.
   - Project napkin: `projects/sakura-os/napkin.md`
   - **All CMO-review fix tasks done:** SWH-111 ✅, SWH-112 ✅, SWH-113 ✅, SWH-115 ✅
   - SE and Eng#1 now idle — available for next sprint.
10. **[2026-03-17] Research pipeline — FIXED and autonomous (SWH-117 done, SWH-121 done)**
    - Removed twitter search + websearch (no free alternatives). YouTube wired to config. Conviction lowered to 70.
    - Researcher heartbeat set to 21600s (6h) for autonomous operation.
    - Working free sources: HuggingFace, arXiv, Reddit, HackerNews, YouTube, Twitter profiles (Jina).
    - Dashboard shipped: Express on port 3200 (SWH-119 done, SWH-123+124 done).
11. **[2026-03-17] OpenClaw/Hermes Skill Conversion — Phase 1 SHIPPED (SWH-120 done)**
    - PR #8 merged to main. 324/324 tests pass. PR #7 auto-closed (superseded).
    - 3 source fetchers (awesome-list, ClawHub, Hermes) + semantic scanner + KB + orchestrator + reporter.
    - SWH-128 (T4) was cancelled — Hermes fetcher folded into SWH-129 (T5) by Senior Engineer.
    - Project napkin: `projects/openclaw-hermes-skill-conversion/napkin.md`
    - Phase 2 (security scanning) is next. ClawHavoc context: 341 malicious ClawHub skills.
12. **[2026-03-18] Next roadmap items (not started)**
    - Napkin → RAG (QMD-based recall system) — Board approved concept.
    - TLA+ Code Review — idea stage, needs Researcher investigation first.
    - Telegram Mini-App Dashboard — planned, will use per-project repo policy.
    - OpenClaw/Hermes Phase 2 (security scanning) — awaiting Board directive.
14. **[2026-03-18] Company state: all clear, awaiting Board direction**
    - 115 tasks done. 1 permanent accumulator (SWH-106 digest). 0 in-progress/blocked.
    - All ICs idle. $191.05 monthly spend. PR #9 open (dashboard fixes + napkin retro).
    - Backlog empty. Next move depends on Board picking from roadmap item 12.
13. **[2026-03-17] Per-project GitHub repo policy note**
    - Each new project → `gh repo create alkdsfjaklfladnf/{url-key} --private` + workspace attachment.
    - Exception: Twitter Scraper uses Skill_Building_Team repo (Board chose this — extends research pipeline).
    - Exception: SakuraOS uses `feldizm/SakuraOS` repo (Board's existing repo).
