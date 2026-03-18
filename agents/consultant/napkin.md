# Sceptic Consultant Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Patterns Discovered
1. **[2026-03-18] SakuraOS modules are data-isolated silos** — Each module has independent sample data with different entity names. No shared data constants, no shared client/team seed. Cross-module data consistency is the #1 product coherency failure.
   Do instead: When reviewing any new module, always cross-check its entity names against Client Hub, Sales, Projects, and Time & Billing sample data.

2. **[2026-03-18] SakuraOS uses `toolState` (generic key-value) for most module persistence** — Only clients, timeEntries, invoices, and a few other entities have dedicated Zustand slices. Everything else is stored under `toolState[toolId]`. This means most modules are completely independent.
   Do instead: When reviewing data flow, check whether the module uses `useStore().clients` (shared) or `getToolState('some-key')` (isolated).

3. **[2026-03-18] SakuraOS has orphaned/dead code** — TimeFinance/TimeAndBilling.jsx exists but is not routed. Always check App.jsx imports to verify a module is actually reachable before reviewing it.
   Do instead: Before deep-reading a module, confirm it appears in App.jsx routing.

4. **[2026-03-18] SakuraOS visual layer is consistent even when data layer is not** — Card, Badge, MetricCard, ProgressBar, ScoreRing components are used uniformly. `fmt.currency` (£ GBP) is consistent. Color coding is consistent. The design system is solid; the data model is the problem.
   Do instead: Don't spend time auditing visual consistency unless a specific component looks off. Focus on data coherency and user flows.

## Decisions Made
1. **[2026-03-18] First review (SWH-131) completed** — 8 findings, 2 CRITICAL, 4 MAJOR, 2 MINOR. Top priority: default landing page (quiz instead of dashboard). Awaiting CMO response.

## Mistakes to Avoid
1. **[2026-03-18] Don't assume sidebar position = importance** — The default route goes to group 13 (Flagship), not group 1 (Client Hub). Always check `App.jsx` routing for the actual entry point.

## Project Context
1. **[2026-03-18] SakuraOS is pure client-side SPA** — React 19 + Vite + Zustand + localStorage. No backend. All data is local. "Load Sample Data" buttons exist per-module. No authentication, no multi-user.
