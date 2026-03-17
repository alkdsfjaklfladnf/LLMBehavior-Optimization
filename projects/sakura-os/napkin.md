# SakuraOS Project Napkin

## Plan (CEO-owned)

### Current State (as of 2026-03-17)
- React 19.2 + Vite 7.3 + Zustand 5.0 + Tailwind 3.4 + Framer Motion + Recharts
- 54 marketing/strategy tools fully implemented (~16K LOC)
- Client Hub exists: Client Directory, Client 360, Onboarding, Client Portal
- Financial Command Centre (5 tabs), Strategy Command Centre (8 tabs), Integrations Hub (4 tabs)
- 10 API platform integrations (Google Ads, Meta, LinkedIn, GA4, GSC, HubSpot, Stripe, SEMrush, Mailchimp, dataBridge)
- No TypeScript, no tests, no backend — pure client-side SPA
- localStorage persistence (Zustand persisted under `elite-agency-suite-v1`)
- "Load Sample Data" exists in Financial CC and Strategy CC
- Branch: `sergiuszW_V1` — NEVER merge without Board permission
- Repo: https://github.com/feldizm/SakuraOS

### Architecture — Phase 2: Operations Layer
Phase 1 (54 strategic/analytical tools) is COMPLETE. Phase 2 adds the operational management layer — turning the platform from a "marketing analysis tool" into a full "agency operating system."

**Key architectural pattern:** Every new module is a mega-component (matching Strategy CC / Financial CC pattern) with tabbed sub-views. Each module has:
- `SAMPLE_DATA` constants for API-free testing
- "Load Sample Data" button in header
- Optional API key integration (green dot = live, amber = sample)
- Zustand store slice for state persistence
- PDF/Excel export capability

### Module Breakdown

**Module 1: Benchmark Simulation Engine** (CORE DIFFERENTIATOR)
- Interactive slider: adjust budget → see projected ROAS, CPA, CTR, conversions, revenue
- Per-channel breakdown (Google Ads, Meta, LinkedIn, etc.)
- Scaling model: linear (small budgets) + logarithmic diminishing returns (large)
- Data sources: synced API data OR sample data
- Lives inside Campaign Live > Performance, but also accessible standalone
- Assigned to: Senior Engineer (complex multi-integration)

**Module 2: Sales Pipeline** (NEW)
- Deal Pipeline: Kanban board with drag-drop, deal cards (value/stage/probability)
- Forecast: Revenue projection from pipeline × stage probabilities
- Optional API: HubSpot, Pipedrive
- Assigned to: Engineer #1 (well-defined CRUD pattern)

**Module 3: Projects & Tasks** (NEW)
- Project Board: Kanban with customizable columns
- All Projects: List/grid view with filtering
- Templates: Reusable project templates
- Workload: Team capacity heatmap/timeline
- Self-contained, no external API needed
- Assigned to: Engineer #1 (after Sales Pipeline)

**Module 4: Time & Billing** (NEW)
- Time Tracker: Timer + manual entry, linked to projects/clients
- Invoices: Generate from time entries, PDF export via existing exportToPDF
- Utilization: Billable vs non-billable, team rates
- Optional API: Stripe, QuickBooks
- Assigned to: Engineer #2 / MiniMax (structured, formula-heavy)

**Module 5: Campaign Live** (NEW — wraps existing campaign tools)
- Performance: Real-time dashboard from ad platform APIs + benchmark slider
- Budget Control: Pacing visualization, overspend alerts
- Creative Perf: A/B comparison, fatigue detection
- Alerts: Threshold-based alerting system
- Optional API: Google Ads, Meta, LinkedIn, TikTok
- Assigned to: Senior Engineer (complex, multi-integration)

**Module 6: Creative Studio** (NEW)
- Briefs: Template-based brief builder
- Asset Library: Upload/manage (IndexedDB for large files)
- Approvals: Approval workflow with status tracking
- AI Creative Lab: Integration point for AI generation APIs
- Optional API: Canva, Figma, OpenAI/Stability
- Assigned to: Engineer #1 (after Projects & Tasks)

**Module 7: Social Media** (NEW)
- Content Calendar: Visual monthly calendar with scheduling
- Post Composer: Multi-platform post creation
- Analytics: Platform analytics dashboard
- Optional API: Buffer/Hootsuite, native platform APIs
- Assigned to: Engineer #1

**Module 8: Email Campaigns** (NEW)
- Campaign Builder: Visual email builder
- Audiences: Segment management
- Performance: Open rates, CTR, conversion tracking
- Optional API: Mailchimp (already integrated), SendGrid, Brevo
- Assigned to: Engineer #2

**Module 9: Activity Feed** (NEW)
- Real-time feed of all actions across the platform
- Filterable by module, user, action type
- Cross-module linking
- Assigned to: Engineer #1 (final polish)

### Implementation Phases
1. **Foundation**: Sales Pipeline + Projects & Tasks (operational backbone)
2. **Revenue Engine**: Time & Billing + Benchmark Simulation Engine
3. **Campaign Ops**: Campaign Live + Creative Studio
4. **Communication**: Social Media + Email Campaigns
5. **Polish**: Activity Feed + cross-module integration + CMO review

### API Key Architecture
Every module follows: `if (apiKey) → live data via apiService; else → sampleData constants`
Visual indicator: green dot = live, amber dot = sample. Existing Integrations Hub manages all keys.

### Testing Without API Keys — YES
Platform is fully testable without API keys. Extend the "Load Sample Data" pattern to all new modules. Industry-specific sample sets (SaaS, eCommerce, Services, Local) already exist in the benchmarks data.

### Critical Rules
- Push to `sergiuszW_V1` branch ONLY
- NEVER merge without Board permission
- Follow existing component patterns (mega-component with tabs, Framer Motion animations, pink design system)
- Use existing UI components from `src/components/UI/`
- Extend `useStore.js` with new slices, don't restructure
- Extend `apiService.js` and `dataBridge.js` for new integrations

## Active Context (updated 2026-03-17)
- **ALL PHASE 2 MODULES DELIVERED.** No open backlog items in this project.
- SWH-84 ✅ Architecture done (CEO authored)
- SWH-85 ✅ Decomposition done
- SWH-91 ✅ Sales Pipeline (Engineer #1)
- SWH-92 ✅ Projects & Tasks (Engineer #1)
- SWH-86 ✅ Phase 2: Time & Billing + Benchmark Engine (CMO)
- SWH-98 ✅ Time & Billing Module (Senior Engineer)
- SWH-97 ✅ Benchmark Simulation Engine (Senior Engineer)
- SWH-111 ✅ Budget Simulator 4 NEXUS changes (Senior Engineer) — sergiuszW_V1
- SWH-113 ✅ Agency Ops profitability wired to Time & Billing (Senior Engineer) — sergiuszW_V1
- SWH-112 ✅ Campaign Live Alerts audit (Manager) — delegated to SE via SWH-115
- SWH-115 ✅ Campaign Live: 8 alert types, anomaly detection, Activity Feed — sergiuszW_V1
- CMO agent: b93fb4e9-e636-401f-9bd8-d47307328e40
- Current branch: sergiuszW_V1 (latest commit: 6566ec0)
- NEVER merge without Board permission

## Shared Discoveries
- ICs must clone https://github.com/feldizm/SakuraOS and checkout sergiuszW_V1 branch
- Follow mega-component pattern (FinancialCC / StrategyCC): tabs + Framer Motion + pink design system + Load Sample Data button
- No TypeScript, no tests, no backend — pure client-side React SPA
- Extend useStore.js (never restructure), extend apiService.js/dataBridge.js for integrations
- New modules live in src/tools/[ModuleName]/[ModuleName]CC.jsx
