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
**DECIDED [2026-03-17]: SocialData API**
- Endpoint: `GET https://api.socialdata.tools/twitter/user/{handle}/tweets`
- Auth: `Authorization: Bearer {SOCIALDATA_API_KEY}`
- Cost: $0.20/1000 tweets, pay-per-use
- No proxy, no login wall, JSON response
- **Requires:** Board sets `SOCIALDATA_API_KEY` env var in adapter config

## Active Context (Manager-owned)

- SWH-79 in_progress — all subtasks assigned, Manager tracks
- SWH-80+81 both DONE by Senior Engineer. SWH-81: `src/research/tweetScorer.ts` — two-tier scorer, branch `feat/SWH-81`, 25 tests, in_review.
- SWH-82+83 assigned to Engineer #1, blocked until dependencies met
- SWH-78 closed — research done
- Board action needed: set `SOCIALDATA_API_KEY` env var in agent adapter configs

## Shared Discoveries

- **[2026-03-17] SocialData API** is best Twitter profile fetcher for this project. No auth complexity, cheap.
- **[2026-03-17] config.ts validation** requires `direction.keywords.length > 0` — Phase 5 engineer needs to patch this for `twitter-profiles` direction (keywords: []).
- **[2026-03-17] Phase 2 types:** `ResearchItem.source` needs `'twitter_profiles'` added to union type.
- **[2026-03-17] CommonJS project** — all ICs must use `jest.mock()` not `jest.unstable_mockModule`.
