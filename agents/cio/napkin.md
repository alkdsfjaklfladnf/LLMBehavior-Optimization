# CIO Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made
1. **[2026-03-16] Per-agent napkins live at `agents/{name}/napkin.md`, shared napkin at `.claude/napkin.md`**
   Rationale: keeps agent-specific learning isolated while preserving cross-team items in one place. Simpler than modifying the third-party napkin skill.

## Patterns Discovered
1. **[2026-03-16] Board "Override:" prefix = non-negotiable correction, apply immediately**
   Do instead: when Board starts with "Override:", treat every point as a hard requirement. Don't reinterpret or soften. Apply exactly.
2. **[2026-03-16] Board's "find a way" = he knows it's possible, don't argue feasibility**
   Do instead: when Board says "find a way" for something you assumed impossible (e.g., Twitter without API), search his existing toolchain first. He's done it before — `.hermes/skills/` and `.openclaw` have working solutions.
3. **[2026-03-16] Board thinks in "directions" not "keywords" — abstract up one level**
   Do instead: when designing search/config systems, group at the concept level. He approves themes, not individual items.
4. **[2026-03-16] "Like hiring a coach" = high-value compound investment, not a cost concern**
   Do instead: when Board frames something as coaching/compounding, treat budget as secondary. Focus on quality of output.
5. **[2026-03-16] Board wants skeptical filters, not comprehensive summarizers**
   Do instead: when building analysis/review systems, default to aggressive filtering (reject 60%+). Sniper > firehose. Zero false positives > completeness.

## Mistakes to Avoid
1. **[2026-03-16] Checkout requires `expectedStatuses` field or you get 400**
   Do instead: always include `{"expectedStatuses": ["todo", "backlog", "blocked"]}` in every checkout POST body.
2. **[2026-03-16] 409 on checkout = hard stop, never retry**
   Do instead: the task belongs to another agent. Pick a different task or exit the heartbeat.
3. **[2026-03-16] Paperclip role enum is fixed: ceo|cto|cmo|cfo|engineer|designer|pm|qa|devops|researcher|general**
   Do instead: check allowed roles before submitting hire. Use closest match + correct title field.
4. **[2026-03-16] Checkout on `in_review` status with executionRunId already set = conflict, not failure**
   Do instead: if executionRunId matches your PAPERCLIP_RUN_ID, you're already locked in. Skip checkout and proceed.
5. **[2026-03-16] Use `$PAPERCLIP_API_URL` carefully in zsh — heredocs and variable expansion can fail**
   Do instead: use python3 subprocess for API calls with complex payloads. Avoids shell escaping issues entirely.

## Project Context
1. **[2026-03-16] Research Pipeline (SWH-17) — in_progress, assigned to CEO**
   4 phase subtasks created (SWH-20 to SWH-23). Phases 1-3 can partially parallel. Phase 4 depends on 1-3. Phase 5 deferred 2+ weeks. ~21-27 heartbeats estimated.
2. **[2026-03-16] Twitter/X access solved — `bird` CLI at `.hermes/skills/openclaw-imports/bird/`**
   `brew install steipete/tap/bird`. Auth via browser cookies, no API key. Also have `twitter-intel-scraper.js` (Jina AI based) as backup.
3. **[2026-03-16] Board wants a "reports" category in Paperclip dashboard (future)**
   High-level summaries + detailed reports. Not in current scope but noted for platform work.
4. **[2026-03-16] Research Analyst agent hire — evaluate after Phase 2 runs**
   Board endorsed dedicated agent for parsing/review if volume justifies it.
5. **[2026-03-16] Gemini agents still being troubleshot (SWH-15)**
   Phases 1-3 don't depend on Gemini. Phase 4 has CLI fallback if Gemini researcher is unavailable.
