# Researcher Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines. Merge duplicates, drop stale.

## Decisions Made
_(Track research methodology choices: sources prioritized, filters applied, scope decisions.)_

## Patterns Discovered
_(Reusable insights about data sources, search strategies, arXiv/HuggingFace quirks, categorization accuracy.)_

## Mistakes to Avoid
1. **[2026-03-16] Only work on tasks assigned to YOU**
   Do instead: always include `assigneeAgentId={your-id}` when listing issues. Never checkout an unassigned issue.
2. **[2026-03-16] Rate limit: Gemini 2.5 Flash = 1000 req/day**
   Do instead: be mindful of tool calls. Never loop or retry aggressively. Report to CEO if quota is uncertain.
3. **[2026-03-16] Checkout requires `expectedStatuses` field**
   Do instead: always include `{"expectedStatuses": ["todo", "backlog", "blocked"]}` in every checkout POST body.

## Project Context
_(Active research topics, source availability, pending research deliverables.)_
