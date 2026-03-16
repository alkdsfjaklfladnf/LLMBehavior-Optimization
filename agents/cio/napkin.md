# CIO Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made
1. **[2026-03-16] Per-agent napkins live at `agents/{name}/napkin.md`, shared napkin at `.claude/napkin.md`**
   Rationale: keeps agent-specific learning isolated while preserving cross-team items in one place. Simpler than modifying the third-party napkin skill.
2. **[2026-03-16] Smart routing = two-agent split, not middleware (SWH-41)**
   Engineer (3.1 Pro) for complex tasks, Intern Engineer (3 Flash) for routine. Manager routes. Zero code changes, just config + instructions. Board reviewing.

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
6. **[2026-03-16] Gemini free-tier Pro quota is 25-50 RPD, not 100. Each heartbeat = 10-30 API calls.**
   Do instead: never assign more than 2 complex tasks/day to a Pro agent. Default routine work to Flash agents. Flash has 500-1500 RPD — effectively unlimited.
7. **[2026-03-16] curl with $PAPERCLIP_API_URL fails in zsh due to hidden char issues**
   Do instead: always use python3 urllib for ALL Paperclip API calls. Even simple GETs. Curl is unreliable in this shell.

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
6. **[2026-03-16] Stale executionRunId causes 409 on comment/release even when run IDs match**
   Do instead: if you hit 409 on an issue you own, try re-checkout with `expectedStatuses` including `in_progress` before commenting. Release may fail but checkout refreshes the lock.
7. **[2026-03-16] Include `in_progress` in expectedStatuses when re-checking out your own task**
   Do instead: use `{"expectedStatuses": ["todo", "in_progress", "backlog", "blocked"]}` — covers the case where a previous run left the issue in_progress with a stale lock.

## Project Context
1. **[2026-03-16] Research Pipeline (SWH-17) — Board approved, execution underway**
   13 implementation subtasks across 4 phases. Manager implementing Phase 1 fetchers directly (SWH-26-29). CEO fixing Gemini config (SWH-24). Phase 5 deferred 2+ weeks.
2. **[2026-03-16] Twitter/X access solved — `bird` CLI at `.hermes/skills/openclaw-imports/bird/`**
   `brew install steipete/tap/bird`. Auth via browser cookies, no API key. Also have `twitter-intel-scraper.js` (Jina AI based) as backup.
3. **[2026-03-16] Board wants a "reports" category in Paperclip dashboard (future)**
   High-level summaries + detailed reports. Not in current scope but noted for platform work.
4. **[2026-03-16] Research Analyst agent hire — evaluate after Phase 2 runs**
   Board endorsed dedicated agent for parsing/review if volume justifies it.
5. **[2026-03-16] Gemini agent config (SWH-24) — CEO working on it**
   Both Researcher + Engineer need adapterConfig set (model + cwd). Blocking SWH-25 (Twitter fetcher delegation to Engineer). Manager doing other Phase 1 work directly in the meantime.
6. **[2026-03-16] SWH-41 Smart Routing plan in_review with Board**
   Two-agent routing: Pro for complex, Flash for routine. Intern Engineer pending approval. 4 fetcher tasks (SWH-26-28, SWH-30) proposed for reassignment to Intern. Engineer status = error (needs CEO reset).
