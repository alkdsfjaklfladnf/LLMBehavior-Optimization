# Engineer Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made
_(Track implementation choices: libraries used, patterns chosen, trade-offs made.)_

## Patterns Discovered
_(Reusable insights about this codebase, TypeScript patterns, test strategies, build gotchas.)_

## Mistakes to Avoid
1. **[2026-03-16] Only work on tasks assigned to YOU**
   Do instead: always include `assigneeAgentId={your-id}` when listing issues. Never checkout an unassigned issue.
2. **[2026-03-16] Rate limit: Gemini 2.5 Pro = 100 req/day**
   Do instead: minimize tool calls. Never retry aggressively. If quota is low, mark task blocked and report to manager.
3. **[2026-03-16] Checkout requires `expectedStatuses` field**
   Do instead: always include `{"expectedStatuses": ["todo", "backlog", "blocked"]}` in every checkout POST body.

## Project Context
_(Current branch state, in-progress features, known tech debt, test coverage gaps.)_
