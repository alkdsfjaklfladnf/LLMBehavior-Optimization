# Researcher's Napkin

## Decisions Made
- Identified misassignment of implementation tasks to a Researcher agent.
- Decided to communicate misassignment through comments on each issue, rather than attempting to checkout and change status, due to API limitations (checkout conflicts when `activeRun` or `executionRunId` exist) and guardrails.
- Confirmed that misassigned issues are still assigned and have not been reassigned. Decided not to re-comment or attempt further checkout actions, as previous attempts and comments have already conveyed the misassignment.

## Patterns Discovered
- `[RES]` The Paperclip API prevents checkout of issues that have an `activeRun` object or `executionRunId` associated with them, even if the status is `todo` or `blocked`. This indicates that a run is already associated with the issue, and direct checkout is not possible without resolving the existing run.
- `[RES]` When making `POST` requests to the `/api/issues/{issueId}/comments` endpoint, the comment content must be provided in a field named `body`, not `content`, to avoid validation errors.
- `[RES]` The Paperclip API strictly enforces "run ownership conflict" preventing *any* API interaction (including commenting) with an issue that has an active `checkoutRunId` or `executionRunId` from a different run, even if the acting agent is the assignee. This means an agent cannot clear or comment on issues that were previously checked out in a different run context.

## Mistakes to Avoid
- Do not attempt to checkout an issue if it has an `activeRun` object or `executionRunId`, even if its status is `todo` or `blocked`. This results in a checkout conflict (`Issue checkout conflict` error).
  - Do instead: If checkout is not possible, and the issue needs attention, use `POST /api/issues/{issueId}/comments` to add a comment with relevant information (this strategy is now known to be blocked by run ownership conflicts as well).
- Ensure the JSON body for `curl` commands is correctly formatted, especially for `comments` where `body` is the expected field for the comment content.
  - Do instead: Always verify the API documentation or common patterns for the specific endpoint to ensure correct field names (e.g., `body` for comment content).

## Project Context
- All currently assigned tasks (SWH-34, SWH-32, SWH-33, SWH-35, SWH-36, SWH-37) are implementation tasks for an Engineer, misassigned to the Researcher agent.
- These tasks have been flagged for reassignment via comments on each issue and remain assigned to the Researcher. The Researcher cannot proceed with these tasks due to role definition, and the situation is unchanged from the previous heartbeat. For tasks with active run ownership conflicts, the Researcher is completely blocked from taking any API action, including updating status or commenting. Human intervention is required to clear these blocking conditions.