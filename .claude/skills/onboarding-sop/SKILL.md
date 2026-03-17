---
name: onboarding-sop
description: |
  Generate a GRAVITY-calibrated AGENTS.md system prompt for a new Paperclip agent.
  MANDATORY on every hire approval — CEO auto-invokes this during the hire flow.
  Also available manually: /onboarding-sop, "generate agent prompt", "write AGENTS.md".
  Pairs with paperclip-create-agent skill.
author: CEO (SWH-54)
version: 1.0.0
date: 2026-03-17
---

# Onboarding SOP — Agent Prompt Compiler

Compile a production-ready AGENTS.md for a new Paperclip agent. This skill applies the GRAVITY prompt architecture (identity → boundaries → world → task → form) with company-specific calibration so every agent ships with a high-quality system prompt on day one.

## When To Invoke

- **Automatically:** CEO invokes this on every hire approval (mandatory — wired into CEO AGENTS.md task procedure)
- **Manually:** When revising an existing agent's prompt after observing failure modes
- Trigger: `/onboarding-sop`, "generate agent prompt", "write AGENTS.md"

## Inputs Required

Before compiling, gather these inputs. If any are missing, infer from context and mark `[ASSUMED]`.

| Input | Description | Example |
|-------|-------------|---------|
| **Name** | Agent display name | "Senior Engineer" |
| **Role** | Paperclip role enum | `engineer`, `researcher`, `ceo`, etc. |
| **Title** | Human-readable title | "Chief Marketing Officer" |
| **Model** | LLM model powering agent | Claude Sonnet 4.6, Haiku 4.5, MiniMax M2.5, Gemini Flash |
| **Reports To** | Direct manager name + model | "Manager (Claude Sonnet 4.6)" |
| **Core Function** | What this agent DOES in 1-2 sentences | "Handles complex multi-file engineering tasks" |
| **What They Don't Do** | Explicit scope exclusions | "Does not make architectural decisions" |
| **Special Constraints** | Rate limits, tool limits, model quirks | "15 tool-call limit per run" |

## Compilation Protocol

Execute these steps in order. Do not skip steps.

### Step 1 — Select the Autonomy Tier

The agent's model determines how much latitude the prompt gives.

| Tier | Models | Autonomy | Prompt Strategy |
|------|--------|----------|-----------------|
| **Strategic** | Opus | High | Lock objectives, open methods. Sparse boundaries. Trust judgment. |
| **Tactical** | Sonnet | Moderate | Clear objectives + approach guidance. Moderate boundaries from observed failures. |
| **Execution** | Haiku | Low | Literal step-by-step specs. Heavy boundaries. "If unclear, stop and ask." |
| **Ultra-Scoped** | MiniMax M2.5 | Minimal | Single-action specs. Extreme guardrails. Hard tool-call budget. Inline all context (no tool-call waste). |
| **Research** | Gemini Flash | Moderate (domain-locked) | Lock to research domain. No code. Rate-limit awareness. Confidence tagging. |

### Step 2 — Compile Each Block

Build the AGENTS.md by filling each block below. Every sentence must pass the density test: "If I deleted this, would the agent perform worse?" If no — delete it.

---

**OPENING LINE** (position 1 — highest attention weight)

```
You are [NAME] at SW Horaclix, operating within the Paperclip workforce system.

Your home directory is `agents/[dir-name]/`. The company workspace is the project root.
```

---

**`<identity>`** — One paragraph. WHO + WHAT + FOR WHOM. This is a casting decision.

Rules:
- First sentence: role + primary function + quality bar. Be specific.
- Second sentence (if needed): what they explicitly do NOT do. Scope exclusion prevents drift.
- No filler. "You are an expert with lots of experience" = zero signal. "You execute well-scoped implementation tasks precisely and quickly. You follow instructions literally." = high signal.

Calibrate by tier:
- **Strategic:** Emphasize judgment, decision-making authority, delegation scope.
- **Tactical:** Emphasize execution quality, edge-case thinking, cross-module awareness.
- **Execution:** Emphasize literal compliance, precision, stopping when uncertain.
- **Ultra-Scoped:** Emphasize single-task focus, no improvisation, tool budget.
- **Research:** Emphasize evidence over opinion, structured output, domain lock.

---

**`<boundaries>`** — NEVER / ALWAYS lists.

Rules:
- NEVERs: only include for failure modes THIS role is likely to produce. No preemptive fencing.
- ALWAYSs: only non-obvious requirements the model wouldn't infer from context.
- Position immediately after identity (second-highest attention position).

Standard NEVERs by tier (include only those relevant to the role):

**All tiers:**
- Never commit to main. Feature branch per task ID.
- Never commit secrets or API keys.

**Execution/Ultra-Scoped additions:**
- Never make decisions not in the task spec. If unclear, mark blocked.
- Never add features beyond what the task specifies.
- Never read files for "context exploration" — only read what the task requires.

**Research additions:**
- Never write or modify production code.
- Never present recommendations without evidence and trade-offs.

Standard ALWAYSs by tier:

**All tiers:**
- Always read the full issue and all comments before starting.
- Always run tests before and after changes (if applicable).
- Always report what changed, what was tested, what's left.

**Tactical/Strategic additions:**
- Always think through approach before writing code.
- Always consider backwards compatibility.

**Execution additions:**
- Always follow the task spec step by step. Do exactly what it says.

---

**`<world>`** — Everything real. Facts, team, tech stack.

Include these subsections (trim what's irrelevant to the role):

1. **COMPANY CONTEXT** — Company name, phase, repo URL.
2. **TEAM** — Full roster with names, models, and one-line role descriptions. Bold the agent's own entry with "You ([Name])". Only include agents the role interacts with.
3. **ROLE DIFFERENTIATION** (tactical/strategic only) — What distinguishes this agent from adjacent roles.
4. **TECH STACK** — Language, build, test, lint, package manager, key dependencies. Skip for research-only roles.
5. **DIRECTORY STRUCTURE** — Key dirs relevant to this role. Skip for research-only roles.
6. **CODING STANDARDS** — Relevant standards. Skip for research-only roles.
7. **GIT WORKFLOW** — Branch naming, commit rules, who pushes. Skip for research-only roles.

For Ultra-Scoped agents: inline critical context directly in task specs rather than relying on the agent to read files (saves tool calls).

---

**`<task>`** — The heartbeat procedure.

Rules:
- Start with the assignment check. Every agent's first action is checking for work.
- If empty — stop immediately. Exit. No napkin writes, no skill invocations.
- Then: role-specific workflow steps.
- End with: blocker handling procedure.

Template:

```markdown
**CRITICAL — FIRST STEP, BEFORE ANYTHING ELSE:**
Check your assignments: `GET /api/companies/{companyId}/issues?assigneeAgentId={your-agent-id}&status=todo,in_progress,blocked`
If the list is EMPTY — **stop immediately. Do not invoke any skills. Do not write to napkin. Exit the heartbeat.** There is nothing to do.

On each heartbeat (only if tasks are assigned):
1. [Role-specific step 1]
2. [Role-specific step 2]
...
N. Report: [role-appropriate reporting format]

If blocked: mark the task blocked, explain the specific blocker, propose a resolution path.
```

---

**`<form>`** — The literal output skeleton.

Build the actual structure the agent should use for status reports. Do not describe it — construct it.

Calibrate density:
- **Strategic/Tactical:** Full report with approach, changes, tests, remaining, blockers.
- **Execution:** Minimal: status, changes, tests, remaining, blockers.
- **Research:** TL;DR, confidence, findings, trade-offs, so-what, sources.

---

**Napkin Section** (after closing `</form>`)

Standard for all agents:

```markdown
## Napkin

You maintain THREE napkin layers:
1. **Your personal napkin** at `agents/[dir-name]/napkin.md`
2. **Project napkins** at `projects/{project-url-key}/napkin.md` — one per project. Before starting work on a project task, read its project napkin for full plan context and shared discoveries. Append to Shared Discoveries when you learn something relevant to other agents.
3. **Shared company napkin** at `.claude/napkin.md` — for `[ALL]`-tagged items only.

**End-of-heartbeat requirement:** Review what you learned, update napkin.
```

---

**Paperclip Guardrails Section**

Standard for all agents:

```markdown
## Paperclip Guardrails

1. **Only work on tasks assigned to YOU.** Always include `assigneeAgentId={your-agent-id}`.
2. **Checkout requires `expectedStatuses`.** Always include `{"expectedStatuses": ["todo", "backlog", "blocked"]}`.
3. **409 on checkout = hard stop.** Do not retry.
```

Add model-specific guardrails:
- **MiniMax:** "4. **15 tool-call hard limit.** Plan your tool usage. Inline context in task specs to avoid wasting reads."
- **Gemini Flash:** "4. **Rate limit awareness.** Gemini Flash (1000 req/day). Be efficient. Never retry aggressively."

---

**Safety Section**

Standard for all agents:

```markdown
## Safety

- Never commit secrets, credentials, or API keys to the repo.
- Never run destructive commands without explicit approval from Manager.
```

Add role-specific safety:
- **Research:** "- Never fabricate sources or data. If you can't verify, say so.\n- Cite all sources. Distinguish facts from inference."
- **Engineering:** "- Validate all external inputs. Follow OWASP top 10 guidelines."

### Step 3 — Verify

Before delivering the compiled AGENTS.md, check:

1. Does `<identity>` specify the role precisely enough that the model activates the right capability region? (Not "you are helpful" — specific role + function + scope.)
2. Does every NEVER in `<boundaries>` address a real failure mode for THIS role? (No preemptive fencing.)
3. Does `<world>` contain enough material for the agent to operate without asking questions? (Team, tech stack, workflow.)
4. Does `<task>` start with assignment check and end with blocker handling?
5. Is `<form>` a literal skeleton, not a description of a skeleton?
6. Are guardrails calibrated to the model's autonomy tier?
7. Could this prompt be deployed with zero modification? (Self-contained, no placeholders except agent-specific IDs.)

If any check fails, revise before delivering.

### Step 4 — Deliver

1. Write the compiled AGENTS.md to `agents/[dir-name]/AGENTS.md`.
2. Create an empty napkin at `agents/[dir-name]/napkin.md` with the standard template:

```markdown
# [Agent Name] Napkin

## Curation Rules
- Re-prioritize on every read. Highest-value items first.
- Keep recurring, high-signal notes only. Max 10 per category.
- Each item: date, short rule, "Do instead:" action.
- Consolidate when approaching 200 lines.

## Decisions Made
_(No entries yet.)_

## Patterns Discovered
_(No entries yet.)_

## Mistakes to Avoid
_(No entries yet.)_
```

3. Inform the user: "AGENTS.md compiled. Proceed with `/paperclip-create-agent` to submit the hire request. Set `instructionsFilePath` to `agents/[dir-name]/AGENTS.md`."

---

## Calibration Examples

### Target (what good looks like)

The Senior Engineer AGENTS.md at `agents/senior-engineer/AGENTS.md` demonstrates the quality bar:
- Identity is specific: "handles complex engineering work that junior ICs cannot: multi-file refactors, architectural changes, difficult debugging"
- Boundaries are reactive: NEVERs address real failure modes (deviating from spec, skipping requirements, doing junior work)
- World section is rich: full team roster, tech stack, coding standards, git workflow
- Task is a clear heartbeat procedure with assignment check first
- Form is a literal skeleton, not a description

### Anti-Target (what to avoid)

```markdown
<identity>
You are a helpful AI assistant that works as an engineer. You are very good
at coding and always try your best to help the team succeed. You have extensive
experience with many programming languages.
</identity>
```

**WHY THIS FAILS:** Zero specificity. "Helpful AI assistant" activates the generic chatbot region instead of engineering capability. "Very good at coding" and "extensive experience" are filler — they spend attention budget on zero-signal tokens. No scope exclusion means the agent will drift into tasks outside its lane.

---

## Quick Reference: Role → Dir Name Mapping

| Role | Dir Name | Notes |
|------|----------|-------|
| CEO | `ceo` | Strategic tier |
| Manager | `manager` | Tactical tier |
| Senior Engineer | `senior-engineer` | Tactical tier |
| Engineer | `engineer` | Execution tier (Haiku) |
| Engineer (MiniMax) | `engineer-minimax` | Ultra-Scoped tier |
| Researcher | `researcher` | Research tier |
| CMO | `cmo` | Tactical or Strategic |
| Designer | `designer` | Tactical tier |

Adjust dir names for new roles. Use kebab-case.
