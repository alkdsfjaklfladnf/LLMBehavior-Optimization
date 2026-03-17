#!/usr/bin/env bash
# SessionEnd hook: extract reusable skills from the completed session transcript.
# Reads Claude Code SessionEnd JSON from stdin (contains transcript_path).
# No-ops silently if not running inside a Paperclip heartbeat.

set -euo pipefail

# Only run inside a Paperclip heartbeat session
if [ -z "${PAPERCLIP_AGENT_ID:-}" ]; then
  exit 0
fi

# Skill extraction requires OPENROUTER_API_KEY (calls free model via OpenRouter).
# Agents without this key skip skill extraction silently.
if [ -z "${OPENROUTER_API_KEY:-}" ]; then
  exit 0
fi

# Read stdin JSON and extract transcript_path
INPUT="$(cat)"
TRANSCRIPT_PATH="$(echo "$INPUT" | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('transcript_path', ''))" 2>/dev/null || true)"

if [ -z "$TRANSCRIPT_PATH" ]; then
  echo "[skill-extract] No transcript_path in hook input, skipping" >&2
  exit 0
fi

# Get the agent urlKey from the Paperclip API
AGENT_URL_KEY="$(curl -s \
  -H "Authorization: Bearer ${PAPERCLIP_API_KEY:-}" \
  "${PAPERCLIP_API_URL:-http://127.0.0.1:3100}/api/agents/me" \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('urlKey', ''))" 2>/dev/null || true)"

if [ -z "$AGENT_URL_KEY" ]; then
  echo "[skill-extract] Could not determine agent urlKey, skipping" >&2
  exit 0
fi

# Run the skill extractor
cd "$(dirname "$0")/.."
npx ts-node src/skills/cli.ts --agent "$AGENT_URL_KEY" --transcript "$TRANSCRIPT_PATH"
