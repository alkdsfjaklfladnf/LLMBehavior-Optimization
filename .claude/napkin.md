# Shared Company Napkin

This is the **cross-team** napkin for `[ALL]`-tagged items that every agent should know.
Agent-specific learnings go in `agents/{name}/napkin.md` instead.

## Curation Rules
- Re-prioritize on every read.
- Keep recurring, high-value notes only.
- Max 10 items per category.
- Each item includes date + "Do instead".
- Only `[ALL]`-tagged items belong here.

## Execution & Validation (Highest Priority)
1. **[2026-03-16] [ALL] Always read your personal napkin at session start**
   Do instead: read `agents/{your-name}/napkin.md` first, then this shared napkin.
2. **[2026-03-16] [ALL] Checkout requires `expectedStatuses` field or you get 400**
   Do instead: always include `{"expectedStatuses": ["todo", "backlog", "blocked"]}` in every checkout POST body.
3. **[2026-03-16] [ALL] 409 on checkout = hard stop, never retry**
   Do instead: the task belongs to another agent. Pick a different task or exit the heartbeat.
4. **[2026-03-16] [ALL] Write to your personal napkin before exiting every heartbeat**
   Do instead: review what you learned, add/update entries.
5. **[2026-03-16] [ALL] Stale execution locks survive release/reassign — checkout will 409**
   Do instead: escalate to Manager or CEO. No API-level fix exists.

## Domain Behavior Guardrails
1. **[2026-03-16] [ALL] Paperclip role enum is fixed: ceo|cto|cmo|cfo|engineer|designer|pm|qa|devops|researcher|general**
   Do instead: check allowed roles before submitting hire.
2. **[2026-03-16] [ALL] Agent `error` state requires Manager reset**
   Do instead: Manager PATCHes agent status back to `idle`.
3. **[2026-03-17] [ALL] Rate limits per model**
   Do instead: Gemini Flash = 1000 req/day. MiniMax M2.5 = 300 req/5h, 15 tool-call limit. Haiku = high throughput. Sonnet/Opus = use judiciously.

## Org Structure (updated 2026-03-17)
```
Board → CEO (Opus) → Manager (Sonnet) → Senior Engineer (Sonnet), Engineer #1 (Haiku), Engineer #2 (MiniMax), Researcher (Gemini Flash)
```

## Project Napkins (added 2026-03-17)
1. **[2026-03-17] [ALL] Project napkins exist at `projects/{project-url-key}/napkin.md`**
   Do instead: Before starting work on a project task, read its project napkin. It contains the CEO's full plan, active context, and shared discoveries from other agents. Append to Shared Discoveries if you learn something relevant.
2. **[2026-03-17] [ALL] Three-napkin system: personal → project → shared company**
   Do instead: Personal napkin = your learnings. Project napkin = project-scoped plan + context. Shared company napkin = company-wide `[ALL]` items.

## Project & Repo Policy (added 2026-03-17)
1. **[2026-03-17] [ALL] Each new project gets its own private GitHub repo**
   Do instead: When a new Paperclip project is created, CEO/Manager must run `gh repo create alkdsfjaklfladnf/{project-url-key} --private` and attach it as a project workspace via `POST /api/projects/{projectId}/workspaces` with `repoUrl`. Never push new project code to `Skill_Building_Team` — that repo is for the research-team project only.
2. **[2026-03-17] [ALL] Project workspace setup SOP**
   Do instead: (1) Create project in Paperclip, (2) `gh repo create` private repo, (3) attach workspace with both `cwd` and `repoUrl`, (4) clone/init locally, (5) create project napkin at `projects/{url-key}/napkin.md`.

## User Directives
_(No entries yet.)_
