# Project Napkin: Twitter Scraper - Research Skill 2.0

**Project ID:** cd4f06d0-a7c2-4b58-9b30-14c281e5a7c7
**Repo:** Skill_Building_Team (extends existing research pipeline)
**Tracking issue:** SWH-77

## Plan (CEO-owned)

### Architecture
Extends existing `src/research/sources/twitter.ts` from keyword-based search to profile-based monitoring of 25 AI Twitter accounts. Five components:

1. **Profile Fetcher** — abstract adapter in `twitterProfiles.ts`, SocialData API concrete adapter
2. **Tweet Scorer** — two-tier (Haiku classifies signal/noise/clickbait, Sonnet deep-analyzes signal)
3. **Backfill Engine** — 25 handles × 33 days, oldest-first, state-tracked in JSON
4. **Config Extensions** — 25 profiles + scorer + backfill settings in search-config.json
5. **Reporter Integration** — wire into existing Paperclip reporter for high-signal alerts

### Phases
| Phase | Issue | Owner | Status | Depends On |
|-------|-------|-------|--------|------------|
| 0 | SWH-77 | Manager (tracking) | in_progress | — |
| 1 | SWH-78 | Manager (did research) | done | — |
| 2 | SWH-80 | Senior Engineer | todo (assigned) | — |
| 3 | SWH-81 | Senior Engineer | todo (assigned, parallel with 80) | — |
| 4 | SWH-82 | Engineer #1 | blocked (assigned, waiting SWH-80) | SWH-80 |
| 5 | SWH-83 | Engineer #1 | blocked (assigned, waiting SWH-80+81+82) | SWH-80+81+82 |

### Critical Path
SWH-80+81 parallel (Senior Engineer) → SWH-82 (Engineer #1) → SWH-83 (Engineer #1) → merge.

### Key Decision: Scraping Method
**UPDATED [2026-03-17]: Jina-based scraper (SWH-110)**
- SocialData API replaced — no paid API key needed
- `fetchTwitterProfiles()` selects adapter via `config.adapterType` ('jina'|'socialdata')
- Jina is default. SocialData available as fallback if key is set.
- 19 tests passing on `feat/SWH-110`

## Active Context (Manager-owned, updated 2026-03-17)

- **ALL PIPELINE PHASES DONE.**
- SWH-78 ✅ Research — SocialData API chosen
- SWH-80 ✅ Profile Fetcher (Senior Engineer)
- SWH-81 ✅ Tweet Scorer (Senior Engineer, merged feat/SWH-81)
- SWH-82 ✅ Backfill Engine (Engineer #1)
- SWH-83 ✅ Config + Reporter wiring (Senior Engineer)
- SWH-110 ✅ SocialData replaced with Jina adapter (feat/SWH-110 pushed) — no API key required
  - `fetchTwitterProfiles()` selects adapter via config.adapterType ('jina'|'socialdata')
  - 19 tests passing
- **SOCIALDATA_API_KEY no longer required** (Jina adapter is default)
- SWH-109 ❌ Cancelled — heartbeat 180s timeout, not recoverable
- SWH-107 → Researcher — minimal HuggingFace-only test (updated description, assigned)
- SWH-105 (Use researcher) — in_progress, waiting on SWH-107 completion

## Shared Discoveries

- **[2026-03-17] SocialData API** is best Twitter profile fetcher for this project. No auth complexity, cheap.
- **[2026-03-17] config.ts validation** requires `direction.keywords.length > 0` — Phase 5 engineer needs to patch this for `twitter-profiles` direction (keywords: []).
- **[2026-03-17] Phase 2 types:** `ResearchItem.source` needs `'twitter_profiles'` added to union type.
- **[2026-03-17] CommonJS project** — all ICs must use `jest.mock()` not `jest.unstable_mockModule`.
