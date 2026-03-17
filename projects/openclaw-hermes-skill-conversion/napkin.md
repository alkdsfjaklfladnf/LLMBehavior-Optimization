# Project Napkin: OpenClaw/Hermes Skill Conversion

## Plan

**Goal:** Build an autonomous pipeline that searches OpenClaw ClawHub, Hermes Agent, and curated skill lists, scans skills semantically, evaluates usability, checks for malware, converts to Paperclip-compatible format, and deploys for team use.

**Architecture:** Sources → Semantic Scanner → Skills KB → Search API → (Phase 2+: Security Scanner → Converter → Deployer)

### Phase Breakdown

1. **Phase 1 (SWH-120): Skill Search Engine** — IN PROGRESS
   - 3 sources: awesome-openclaw-skills (5,366 skills), ClawHub API, Hermes Agent GitHub
   - Semantic scanning via free LLM (mistral-small on OpenRouter)
   - Skills KB at `data/skill-search/skills-kb.json`
   - `searchSkills(query)` function for natural language search
   - Branch: `feat/SWH-120`
   - 5 subtasks: T1 (types/config/KB) → T2+T3+T4 (sources, parallel) → T5 (scanner/orchestrator)

2. **Phase 2: Security Scanner** — NOT STARTED
   - Malware detection (ClawHavoc incident: 341 malicious skills found in ClawHub)
   - Prompt injection detection
   - Env var / secret exposure scanning
   - Build from non-malware core code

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

- [2026-03-17] Phase 1 plan created by CEO. SWH-120 assigned to Manager for decomposition.
- [2026-03-17] Paperclip project: `openclaw-hermes-skill-conversion` (ID: 965f3fee-19e6-456b-90ea-5aab763c0686)
- [2026-03-17] Goal: "Ultimate agency tool for CMO/CRO meta dashboard view"
- [2026-03-17] **DECOMPOSITION DONE.** 5 subtasks created, awaiting CEO assignment:
  - SWH-125 (T1): Types+Config+KB → Haiku `9717f883`
  - SWH-126 (T2): awesome-list source → Haiku `9717f883`
  - SWH-127 (T3): ClawHub source → Senior Eng `ac57b716`
  - SWH-128 (T4): Hermes source → MiniMax `459874fc`
  - SWH-129 (T5): Scanner+Orchestrator → Senior Eng `ac57b716` (after T1-T4 done)

## Shared Discoveries

(none yet)
