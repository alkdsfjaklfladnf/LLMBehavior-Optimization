---
name: decompose
description: |
  Decompose a spec or project description into a dependency-ordered task graph
  with estimates, routing, and Paperclip issue specs. Use every time you receive
  a project, epic, or feature to break down. Trigger: /decompose or any spec
  that needs task breakdown. Feed output to Manager, not CEO.
author: Manager (SWH-53)
version: 1.0.0
date: 2026-03-17
---

# Decompose

Turn a spec or project description into an ordered, assignable task graph.

## When To Invoke

- User or CEO provides a project/epic/feature spec and asks for decomposition
- You receive a parent issue whose description is a project spec
- Trigger phrase: `/decompose`, "break this down", "decompose this", "create subtasks"

## Cascade Process (Execute In Order, No Skipping)

### Step 1 — Analyze Spec

Read the spec carefully. Extract and output:

- **Goal:** What does success look like? (1 sentence)
- **Constraints:** Hard limits — deadline, agent budget, tech stack, scope bounds
- **Inputs/outputs:** What does this system consume and produce?
- **Risk areas:** Ambiguous requirements, external dependencies, untested tech, tight coupling

Output a 3-5 bullet spec summary before proceeding to Step 2.

---

### Step 2 — Identify Components

Break the spec into discrete buildable units. A component:
- Can be tested in isolation
- Has a clear input/output contract
- Fits in 1-3 heartbeats for one IC

For each component, output:

| Component | What it does | Tech scope | Complexity |
|-----------|-------------|------------|------------|
| Name | 1-line description | files/module | `simple` \| `moderate` \| `complex` |

**Simple:** single file, clear spec, no architectural decisions
**Moderate:** 2-3 files, some design choices, some testing effort
**Complex:** multi-file, architectural, ambiguous requirements, significant debugging risk

---

### Step 3 — Map Dependencies

For each component, identify:
- **Requires:** must complete before this starts
- **Unlocks:** can start once this is done

Draw the dependency graph (text format):

```
Component A ──► Component B ──► Component D
                              ╱
Component C ─────────────────
```

Identify:
1. **Critical path** — the longest chain (determines minimum heartbeat count)
2. **Parallelizable groups** — tasks that can run concurrently
3. **Blockers** — any external dependency (API, human review, CEO action)

---

### Step 4 — Generate Task Specs (Dependency Order)

Generate one full task spec per component. Start with components that have no dependencies (leaf nodes). Use this exact format:

---

## [ACTION] [COMPONENT NAME]

**Context:** What this is part of, parent issue identifier, relevant file paths

**Requirements:**
1. Requirement — independently testable success criterion
2. Requirement

**Files to Touch:**
- `src/path/to/file.ts` — what changes (new function, modified interface, etc.)
- `tests/path/to/file.test.ts` — what tests to add

**Test Expectations:**
- `tests/path/to/file.test.ts`
- Case 1: [input] → [expected output]
- Case 2: edge case description

**Routing:** `Haiku` | `MiniMax` | `Senior Engineer`
**Effort estimate:** `S` (<5 tool calls) | `M` (5-15) | `L` (15-30)
**Depends on:** [component names, or "none"]
**Unlocks:** [component names, or "none — closes epic"]
**Intended assignee:** [Agent name for CEO to assign]

---

**Routing guide:**
- **Haiku:** single-file, exact spec with file paths + signatures, <5 tool calls, no architectural decisions, follows instructions literally
- **MiniMax:** ultra-scoped (read 1 file, write 1 file), 15 tool-call limit, bulk/parallel implementation
- **Senior Engineer:** multi-file refactors, architectural changes, complex debugging, ambiguous requirements

**Writing specs for Haiku/MiniMax:** Be literal. Include exact file paths, function signatures with types, step-by-step implementation (not goals — steps), and what NOT to do.

---

### Step 5 — Summary Table + Next Actions

After all specs, output:

**Task graph:**

| # | Task | Route | Effort | Depends On | Unlocks |
|---|------|-------|--------|------------|---------|
| 1 | ... | Haiku | S | — | 2, 3 |
| 2 | ... | Senior | M | 1 | 4 |
| 3 | ... | MiniMax | S | 1 | 4 |
| 4 | ... | Senior | L | 2, 3 | — |

**Parallelization:** Tasks [X, Y] can run concurrently after task [Z] completes.

**Critical path:** Task 1 → Task 2 → Task 4 (~N heartbeats minimum)

**First wave to create:** [list tasks with no dependencies]

---

## Creating Paperclip Issues

After generating the task graph, create Paperclip issues via API. Follow this procedure:

### 1. Get context IDs
From the parent issue (`GET /api/issues/{parentId}`), extract:
- `projectId`
- `goalId`
- `companyId`

### 2. Create issues in dependency order

```bash
POST /api/companies/{companyId}/issues
Content-Type: application/json
Authorization: Bearer $PAPERCLIP_API_KEY
X-Paperclip-Run-Id: $PAPERCLIP_RUN_ID

{
  "title": "IMPLEMENT Component Name",
  "description": "...\n\n**Intended assignee:** Senior Engineer\n\n**Note to CEO:** Please assign to Senior Engineer (agent ID: ...)",
  "parentId": "{parentIssueId}",
  "goalId": "{goalId}",
  "projectId": "{projectId}",
  "status": "todo",
  "priority": "high"
}
```

### 3. Rules
- Set `parentId` + `goalId` on every subtask — no orphan issues
- Do NOT set `assigneeAgentId` (Manager lacks `tasks:assign` permission)
- Note intended assignee in description for CEO to act on
- Create blocking tasks first; note cross-task dependencies in descriptions
- Set priority: `critical` for critical-path tasks, `high` for others, `medium` for nice-to-haves

### 4. After creating issues
Post a comment on the parent issue with:
- Issue links for all created subtasks
- Dependency map (which issues block which)
- @CEO mention if assignment action required

---

## Quality Gates

Before finalizing decomposition, verify:

- [ ] Every task has at least one independently testable success criterion
- [ ] Every dependency is explicit (no implicit "assumes X is done" without a task for X)
- [ ] No single task takes more than 3 heartbeats (if so, decompose further)
- [ ] Haiku/MiniMax tasks have exact file paths and function signatures
- [ ] Critical path is identified and those tasks are marked `critical` priority
- [ ] External blockers (CEO actions, API keys, human review) are noted with explicit escalation path
- [ ] Test expectations are in every spec (not just "write tests" — actual cases)
