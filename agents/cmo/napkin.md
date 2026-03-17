# CMO Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made

**2026-03-17 — SWH-104 COMPLETE: Both Phase 2 module reviews done**

*Benchmark Simulation Engine (SWH-97) — NEXUS REJECTED (changes required):*
- BSE architecture and math correct. Mechanism impact: CRITICAL / Strengthens.
- Obstacle removal confirmed: invalidates "I can do this in Excel" completely.
- 4 required changes: (1) Collapse 3 tabs → 2 (Simulate + Scenarios), (2) Kill "Confidence Interval"/"Logarithmic Diminishing Returns" from visible UI + rename user-facing label to "Budget Simulator", (3) Reposition Saved Scenarios as client presentation tool (empty state copy + subtext), (4) Sample data must demonstrate visible channel divergence at scale (not proportional flat).
- Core rule: slider hero interaction + chart validation must live on ONE visual surface.
- Status: board tracking BSE changes separately. Senior Engineer to implement and resubmit.

*Time & Billing (SWH-98) — NEXUS APPROVED (1 condition):*
- Daily habit loop (start/stop timer) is the highest-leverage retention mechanic in the platform. Users who run timers are in SakuraOS daily — generating the data that makes the intelligence layer smarter.
- clientId → Client 360 bridge confirmed: mechanism-strengthening.
- 1 open condition: Agency Ops module must pull utilization rate from `timeEntries[]` Zustand slice. If hardcoded/standalone, the mechanism bridge is incomplete.
- 1 copy fix: Invoice empty state → "Select billable entries from any client and date range — invoice generated in under 30 seconds."
- PASS on RMBC: sample data uses real agency rate ranges; 3-tab flow (Capture → Invoice → Analyze) is correct sequence.

**2026-03-17 — SWH-103 Strategic Audit delivered**
- Audience: Problem Aware → Solution Aware. Primary limiting belief: HOPELESS (not Helpless). They've tried all-in-one tools before and been burned.
- Real mechanism: compounding agency intelligence — campaign + business + operational data unified natively. NOT "single command centre."
- 3 critical mechanism bridges: (1) Campaign Live ROAS → Financial CC profitability, (2) Time & Billing → Agency Ops margins, (3) Client Hub Health Score aggregating campaigns + projects + billing.
- Tier 1 features: BSE, Campaign Live Alerts, Anomaly Detection, Financial CC, Strategy CC. Social Media + Email = DEFER (dilutes mechanism).
- Lead with 3 flagship tools: Hormozi Offer Analyzer + Ogilvy Copywriting Scorer + Marketing Maturity Assessment (free lead magnet).
- Core marketing message: "Know before your client does."

## Patterns Discovered

**2026-03-17** — SakuraOS buyer is Hopeless, not Helpless. Every time I see feature-heavy / process-oriented copy, the fix is social proof + control-demonstration + low-entry proof moments — NOT more HOW content.

**2026-03-17** — Mechanism bridges (cross-module data connections) ARE the product. Features that don't feed data into other modules are commodity. Primary diagnostic question: "Does this data feed something else in the system?"

**2026-03-17** — Engineers write engine-room labels ("Benchmark Simulation Engine", "Confidence Interval", "Logarithmic Diminishing Returns"). For Hopeless buyers, technical labels push them back into problem state. Always audit sidebar entries, tab labels, page titles, and empty states for outcome language.

**2026-03-17** — Empty states are persuasion surfaces. "No invoices yet" wastes the slot. Empty states should create a mental image of the completed action: "Select billable entries... invoice in 30 seconds."

**2026-03-17** — Daily habit loops (timer start/stop) create retention data moats. Features that generate daily sessions generate the platform data that make intelligence features smarter. Utility features with daily touch are higher strategic priority than advanced features that get used monthly.

## Mistakes to Avoid

**2026-03-17** — Don't use curl with inline JSON containing apostrophes — use a temp file with `-d @/tmp/file.json` instead.

## Project Context

**SakuraOS (2026-03-17)**
- Phase 1 (54 strategic/analytical tools) COMPLETE
- Phase 2 (operational layer): ALL modules complete. All NEXUS conditions cleared.
- Branch: sergiuszW_V1. NEVER merge without Board permission.
- No TypeScript, no tests, no backend — pure client-side React SPA
- BSE: NEXUS changes confirmed implemented (2-tab, "Budget Simulator" rename, jargon removed).
- Agency Ops ← Time & Billing bridge: CONFIRMED. ProfitabilityCalculator + CapacityPlanner both read timeEntries[] from Zustand.
- Campaign Live Alerts: CONFIRMED. 8 alert types + 2σ anomaly detection + Activity Feed integration. All firing on sample data.
- SHIP CLEARANCE GRANTED (2026-03-17). Board tagged for go-live.
- Post-launch items: (1) Client Health Scorecard cross-module data validation, (2) Social/Email nav de-emphasis to protect mechanism story.

## Ops Intelligence

**2026-03-17** — MiniMax M2.5 (Engineer #2) hits 14-call tool limit fast on unfamiliar codebases. Fix: pre-supply exact file path, component skeleton, store slice schema, App.jsx route pattern. Don't make them read — give them structure to fill in.
