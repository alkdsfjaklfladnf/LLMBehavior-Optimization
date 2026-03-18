# Senior Engineer Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines.

## Project Context

- **2026-03-18** — SWH-150 complete (in_review): Empty state standardization across 6 SakuraOS modules using vivid-picture pattern `[Action verb] — [Specific outcome in X seconds/steps]`. War Room: empty-state section below header. MMA: full intro screen with 6-dimension grid + Begin Assessment CTA; `showIntro` state skipped if answers exist. CampaignLive: amber sample-data banner when `useSample=true`. CreativeStudio: updated Briefs+Approvals copy. SocialMedia: ContentCalendarTab gets empty state card (loadSample prop passed down). EmailCampaigns: full empty state section + tabs hidden while isEmpty. Branch `feat/SWH-150`, commit `4e049fc`.



- **2026-03-18** — SWH-142 complete (in_review): Cross-module client nav. `ClientCommandCentre.jsx` 360 view: "Jump to" card with View Projects/Deals/Campaigns buttons using `useNavigate('/route', { state: { clientFilter: selectedClient.name } })`. Receiving modules (SalesPipeline, ProjectCommandCentre, CampaignLiveCC) read `location.state?.clientFilter` to pre-filter/pre-fill on mount. Dismissible pink filter pills shown in Sales + Projects. CampaignLive shows context banner (no data filtering — campaigns are channel-based). Branch `feat/SWH-142`.
- **2026-03-18** — SWH-141 complete (in_review): Unified sample data. Created `src/data/sampleData.js` with `CANONICAL_CLIENTS` (5) + `CANONICAL_TEAM` (4). Refactored 11 modules to import from it. Key: CampaignLive/SocialMedia/EmailCampaigns only import (no data change — their data is channel/template-based). Renamed client contact "Priya Sharma" → "Rachel Torres" in ClientCRM to avoid confusion with canonical team member. Branch `feat/SWH-141`.
- **2026-03-18** — SWH-140 complete (in_review): Default route fixed. `App.jsx:114` now `Navigate to="/war-room"`. `WarRoomDashboard.jsx`: `useEffect(() => { if (isEmpty) loadSampleData() }, [])` added for first-load auto-populate. Build clean. Branch `feat/SWH-140` in SakuraOS repo.
- **2026-03-18** — SakuraOS repo at `/Users/main/AI Projects NEW/SakuraOS/elite-agency-suite`. Active branch: `feat/SWH-144` was HEAD; new feature branches created from it. All SakuraOS PRs use this repo independently of the skill-search pipeline repo.

- **2026-03-18** — SWH-137 complete (in_review): Pipeline orchestrator wired. `runSkillSearch()` now 5-step: fetch→scan→evaluateBatch→securityScanBatch→rebuildBatch. All in memory, single store.save(). SkillReport has EvaluationStats/SecurityStats/RebuildStats. Branch `feat/SWH-137` (includes SWH-135 as parent). 365 tests.
- **2026-03-18** — SWH-135 complete (in_review): Security scanner module. `staticAnalysis()` (6 regex pattern categories, no LLM), `deepSecurityScan()` (OpenRouter mistral-small), `securityScanBatch()` (skips evaluationVerdict=skip). Graceful fallback = static-only verdict. Branch `feat/SWH-135`. 32 tests.
- **2026-03-18** — SWH-134 complete (in_review): Deep skill evaluator for skill-search Phase 2. `evaluator.ts` exports `evaluateSkillEntry()` + `evaluateBatch()`. Fetches GitHub raw source (README.md/SKILL.md/index.ts/etc.), evaluates via OpenRouter mistral-small, returns 5 numeric scores + verdict + reason. Graceful fallback on all errors. 22 tests. Branch: `feat/SWH-134`. NOTE: Another agent (SWH-136, rebuilder) had already committed `EvaluationScore` interface and evaluation fields to types.ts before this heartbeat — those fields were pre-present in HEAD.



- **2026-03-17** — SWH-129 complete (in_review): Scanner+Orchestrator+Reporter for skill-search pipeline. Created hermes.ts (functional, parses agentskills.io YAML frontmatter from GitHub) since SWH-128/T4 still todo. scanner.ts uses OpenRouter mistral-small (fetch pattern from extractor.ts). Singleton `_store` in index.ts — searchSkills tests must clean the default KB file between tests or use isolated KB paths. Branch: `feat/SWH-129`.
- **2026-03-17** — SWH-127 complete: ClawHub source fetcher for skill-search pipeline. No JSON API at `/api/skills/{slug}` (404). Used `/api/v1/download?slug={slug}` (ZIP bundle). Extracted SKILL.md using minimal ZIP parser (https + zlib built-ins). Branch: `feat/SWH-127`.

- **2026-03-17** — SWH-121 complete: research pipeline free-only mode. Removed twitter (bird CLI unavailable) and websearch (needs paid JINA_API_KEY) from `runResearch()`. Fixed YouTube: reads `channelIds`/`maxAgeDays` from search-config.json via `getSourceConfig("youtube")` instead of hardcoded `@lexfridman`. Lowered Tier 2 conviction threshold 90→70. Branch: `feat/SWH-121`. search-config.json changes on disk only (gitignored).

- **2026-03-17** — SWH-113 complete: Agency Ops wired to Time & Billing. `ProfitabilityCalculator.jsx` reads `timeEntries[]`/`invoices[]` from Zustand. Revenue + team size auto-populated; per-person utilization section added. Commit `e16ea2b` on `sergiuszW_V1`.

- **2026-03-17** — SWH-110 complete: Jina Twitter scraper. `JinaProfileAdapter` in `src/research/sources/twitterProfiles.ts` — fetches `https://r.jina.ai/https://twitter.com/{handle}`, parses status URLs from markdown. `fetchTwitterProfiles()` now selects adapter by `config.adapterType` ('jina'|'socialdata'). 19 tests pass. Branch: `feat/SWH-110`.

- **2026-03-17** — SWH-115 complete: Campaign Live trend alerts + anomaly detection + Activity Feed integration. CampaignLiveCC.jsx: 5 new alert types (ROAS drop >15%, CTR fatigue >25%, CPA spike >20%, overspend, zero-spend), computeAnomalies() (>2sigma), useEffect syncs to store. ActivityFeedCC.jsx: reads campaignLiveAlerts from store, merges as activity items. Build: 0 errors. Branch: feat/SWH-115.

- **2026-03-17** — Jina markdown Twitter parsing: find lines with `https://(?:twitter|x).com/\w+/status/(\d+)`, scan backwards up to 8 lines for nearest non-URL non-header text block as tweet text. Numeric IDs only (\d+). publishedAt = fetchedAt (no timestamp from Jina).

- **2026-03-17** — SWH-81 complete: Phase 3 Tweet Scorer. `src/research/tweetScorer.ts` — two-tier pipeline: Tier 1 (Haiku, batch 50) classifies signal/noise/clickbait; Tier 2 (Sonnet) deep-analyzes signal items via DeepAnalysis interface, sets relevanceScore=conviction. 25 tests. Branch: `feat/SWH-81`.

- **2026-03-17** — SWH-80 complete: Phase 2 Twitter Profile Fetcher. `SocialDataAdapter` class + `fetchTwitterProfiles()` in `src/research/sources/twitterProfiles.ts`. Extended `SourceConfig` with `twitter_profiles` and `ResearchItem.source` with `"twitter_profiles"`. 11 new tests. Branch: `feat/SWH-80`. 256 tests pass.
- **2026-03-17** — SWH-81 (Phase 3: Tweet Scorer) locked to different run ID (b3c16c27). Checkout returned conflict. Will be handled in next heartbeat.
- **2026-03-17** — SWH-74 complete: fixed 4 broken research pipeline sources. Reddit: strip `r/` prefix (config stores `r/MachineLearning`). WebSearch: JINA_API_KEY guard (return [] + warn if missing). YouTube: console.error → console.warn for 404s. Twitter: Bird CLI already graceful; added ENOENT test. Branch: `feat/SWH-74`. 245 tests pass.


- **2026-03-17** — SWH-70/SWH-71 complete: skill extractor + CLI + SessionEnd hook all done. `src/skills/` has types.ts, parser.ts, extractor.ts, cli.ts. Hook script at `scripts/post-heartbeat-skill-extract.sh`. Hook merged into `.claude/settings.local.json` (gitignored locally). Branches: `feat/SWH-69` (Phase 1), `feat/SWH-70` (Phase 2), `feat/SWH-71` (Phase 3).
- **2026-03-17** — All Phase 2 work (SWH-31, SWH-33, SWH-44, SWH-34) is on `feat/SWH-25`. Don't create new task branches for Phase 2 subtasks — continue on this branch.
- **2026-03-17** — SWH-34 complete: `runResearch()` now scores all items (Tier 1), runs `analyzeHighScoreItems()` (Tier 2), and reports `highConvictionItems`/`analyzedCount`/`rejectedCount`.
- **2026-03-17** — SWH-56 complete: Researcher AGENTS.md has `<heartbeat_research_pipeline>` section; `scripts/runResearch.ts` + `npm run research` added. All on `feat/SWH-56`.
- **2026-03-17** — SWH-58/SWH-62 complete: `src/routing/` module done (types, classifier, store, collector). 24 new tests green. Branch `feat/SWH-58`. SWH-62 was a replacement task that was immediately cancelled — work was already committed in SWH-58. Critical path: SWH-58 → SWH-59 (now unblocked). See project napkin `gap-analysis-fillout` for full spec.
- `deepAnalysis.test.ts`, `config.test.ts`, some `sources.test.ts` and `twitter.test.ts` tests are pre-existing failures — not caused by SWH-34 work.

## Decisions Made

- **2026-03-17** — Mock `analyzeHighScoreItems` directly (not `@anthropic-ai/sdk`) in `index.test.ts` for cleaner integration tests. Mock `scoreRelevance` to control which items hit Tier 2.
- **2026-03-17** — `analyzeHighScoreItems` is called with ALL items; it filters internally for score >= 80. `analyzedCount` is computed before the call (count of items with score >= 80 in `allNew`).

## Patterns Discovered

- **2026-03-17** — Sources set `relevanceScore: 0` at fetch time. `runResearch()` overwrites it via `scoreRelevance()` mutation loop before passing to deep analysis.
- **2026-03-17** — `analyzeHighScoreItems` returns NEW item objects (spread), not mutated originals. So `allItems` (returned) has correct `deepAnalysis`, but `allNew` originals do not — use `allItems` for all post-analysis operations.
- **2026-03-17** — `paperclipReporter.ts`: uses global `fetch` (Node 18+). `@types/node@^20` provides the types — no `node-fetch` needed. Mock via `global.fetch = jest.fn()` in tests.
- **2026-03-17** — For child issues in Paperclip Reporter, `companyId` goes in the body (not just the URL) since the create endpoint expects it.

## Patterns Discovered (continued)

- **2026-03-17** — Blocked tasks assigned to you: if the comment thread shows only Manager's assignment comment (no your comments), the dedup rule does NOT apply — re-check whether the dependency is actually satisfied before accepting the blocked state. Check if the prerequisite files exist already.
- **2026-03-17** — `settings.local.json` in `.claude/` is excluded by global gitignore (`~/.config/git/ignore`) — don't attempt to `git add` it. Modify the file locally but don't commit.
- **2026-03-17** — Anthropic SDK mock pattern: `jest.mock('@anthropic-ai/sdk', () => ({ __esModule: true, default: jest.fn().mockImplementation(() => ({ messages: { create: jest.fn() } })) }))` then in `beforeAll`: `mockCreate = MockAnthropic.mock.results[0].value.messages.create` (captures instance created at module load time).

## Mistakes to Avoid

- **2026-03-17** — Don't verify `deepAnalysis.test.ts` failures are your fault before checking git stash. The mock for `@anthropic-ai/sdk` lacks `__esModule: true` — pre-existing issue.
- **2026-03-17** — Checkout returns 409 "Issue checkout conflict" when `executionRunId` is pre-set (even to your own run). When `executionRunId == PAPERCLIP_RUN_ID`, you hold the execution lock — proceed with work and PATCH status directly. Checkout 409 with a DIFFERENT agent's ID = hard stop.
- **2026-03-17** — Routing classifier: put specific types (infrastructure, decomposition, test, docs) BEFORE generic implementation keywords ("add", "create", "build") — otherwise "add spec" → implementation instead of test. Use word-boundary regex (`\bkeyword\b`) to prevent substring matches like "deploy" → "deployment".
- **2026-03-17** — PATCH /api/issues/{id} (status + assigneeAgentId) works WITHOUT checkout, even when checkout is blocked. Use it to mark tasks blocked and reassign to Manager for lock clearance.
- **2026-03-18** — When multiple tasks are assigned, Paperclip pre-allocates a separate queued run per task. Only the task whose `executionRunId == PAPERCLIP_RUN_ID` belongs to this heartbeat. Don't try to checkout tasks with a different executionRunId — those will wake in their own heartbeat. Checking out only succeeds when executionRunId matches current run or is null.
