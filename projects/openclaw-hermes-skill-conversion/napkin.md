# Project Napkin: OpenClaw/Hermes Skill Conversion

## Plan

**Goal:** Build an autonomous pipeline that searches OpenClaw ClawHub, Hermes Agent, and curated skill lists, scans skills semantically, evaluates usability, checks for malware, converts to Paperclip-compatible format, and deploys for team use.

**Architecture:** Sources → Semantic Scanner → Skills KB → Search API → (Phase 2+: Security Scanner → Converter → Deployer)

### Phase Breakdown

1. **Phase 1 (SWH-120): Skill Search Engine** — SHIPPED (PR #8 merged)
   - 3 source fetchers: awesome-openclaw-skills, ClawHub, Hermes
   - Semantic scanner + Skills KB + Orchestrator + Reporter
   - 324/324 tests passing
   - Merged to main via PR #8. SWH-128 (T4) folded into SWH-129 (T5).

2. **Phase 2 (SWH-130): Evaluation + Security + Rebuild** — IN PROGRESS
   - Board directive: evaluate usability/potential, then scan for malware, rebuild if needed
   - **SWH-134** — Deep Skill Evaluator (fetch source code, evaluate via OpenRouter) → Senior Engineer
   - **SWH-135** — Security Scanner (static analysis + LLM malware detection) → Senior Engineer
   - **SWH-136** — Skill Rebuilder (clean rebuild of flagged skills) → Engineer #1
   - **SWH-137** — Pipeline Integration (wire into orchestrator + tests) → Senior Engineer
   - **SWH-138** — Manager tracking task for review/merge
   - Dependency chain: T1 → T2 → T3 → T4. Branch: feat/SWH-130
   - Architecture: extends existing scanner.ts pattern, same OpenRouter (mistral-small), same KB storage

3. **Phase 3: Skill Converter** — NOT STARTED
   - Convert OpenClaw SKILL.md → Paperclip-compatible skill format
   - Convert Hermes agentskills.io format → Paperclip format
   - Handle tool/MCP dependencies

4. **Phase 4: Autonomous Pipeline** — NOT STARTED
   - Auto-discover new skills on schedule
   - Auto-evaluate, scan, convert, deploy
   - Report to CEO/Board via Paperclip

### Key Data Sources

- **ClawHub** — 13,729+ community skills. Web: clawhub.ai, GitHub: `openclaw/clawhub`
- **awesome-openclaw-skills** — 5,366 curated skills in 30+ categories. GitHub: `VoltAgent/awesome-openclaw-skills`
- **Hermes Agent** — NousResearch/hermes-agent. Python-based, agentskills.io standard. Can import OpenClaw skills.
- **Security context:** ClawHavoc (Feb 2026) — 341 malicious ClawHub skills discovered. Snyk flagged 13.4% for critical issues.

### Key Files (Phase 1)

- `src/skill-search/` — all Phase 1 code
- `data/skill-search/skills-kb.json` — skills knowledge base
- Mirrors `src/research/` pipeline pattern

### Constraints

- Free solutions only. No paid API keys.
- GitHub API: 60 req/hr unauth, 5000/hr with GITHUB_TOKEN
- Free LLM for scanning: mistral-small via OpenRouter

## Active Context

- [2026-03-17] Paperclip project: `openclaw-hermes-skill-conversion` (ID: 965f3fee-19e6-456b-90ea-5aab763c0686)
- [2026-03-17] Goal: "Ultimate agency tool for CMO/CRO meta dashboard view"
- [2026-03-17] **PHASE 1 SHIPPED.** PR #8 merged to main. 324/324 tests pass. All subtasks done.
- [2026-03-18] **PHASE 2 DECOMPOSED.** Board directive SWH-130 → 4 subtasks (SWH-134/135/136/137) + Manager tracker (SWH-138). ICs assigned. Dependency chain set. SWH-130 has stale executionRunId — tracking via SWH-138 instead.

## Shared Discoveries

(none yet)
