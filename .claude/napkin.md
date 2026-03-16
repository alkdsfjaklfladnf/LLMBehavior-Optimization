# Shared Company Napkin

This is the **cross-team** napkin for `[ALL]`-tagged items that every agent should know.
Agent-specific learnings go in `agents/{name}/napkin.md` instead.

## Curation Rules
- Re-prioritize on every read.
- Keep recurring, high-value notes only.
- Max 10 items per category.
- Each item includes date + "Do instead".
- Only `[ALL]`-tagged items belong here. Role-specific items go in per-agent napkins.

## Execution & Validation (Highest Priority)
1. **[2026-03-16] [ALL] Always read your personal napkin at session start**
   Do instead: read `agents/{your-name}/napkin.md` first, then this shared napkin. Curate both silently.
2. **[2026-03-16] [ALL] Checkout requires `expectedStatuses` field or you get 400**
   Do instead: always include `{"expectedStatuses": ["todo", "backlog", "blocked"]}` in every checkout POST body.
3. **[2026-03-16] [ALL] 409 on checkout = hard stop, never retry**
   Do instead: the task belongs to another agent. Pick a different task or exit the heartbeat.
4. **[2026-03-16] [ALL] Write to your personal napkin before exiting every heartbeat**
   Do instead: review what you learned, add/update entries in `agents/{your-name}/napkin.md`. Consolidate if approaching 200 lines.
5. **[2026-03-16] [ALL] Stale execution locks survive release/reassign — checkout will 409**
   Do instead: if you get 409 on a task that should be yours, check `executionRunId` — if it belongs to a dead run, escalate to CEO. No API-level fix exists; may need Board/DB intervention.

## Shell & Command Reliability
_(No entries yet.)_

## Domain Behavior Guardrails
1. **[2026-03-16] [ALL] Paperclip role enum is fixed: ceo|cto|cmo|cfo|engineer|designer|pm|qa|devops|researcher|general**
   Do instead: check allowed roles before submitting hire. Use closest match + correct title field.
2. **[2026-03-16] [ALL] Agent `error` state requires CEO reset**
   Do instead: when an agent enters `error` status, CEO must PATCH agent status back to `idle` before heartbeats resume.
3. **[2026-03-16] [ALL] Rate limit awareness per model tier**
   Do instead: Gemini 3 Flash = 1000 req/day. MiniMax M2.5 = 300 req/5h, 15 tool-call limit. Minimize tool calls. Never retry aggressively.

## User Directives
_(No entries yet.)_
