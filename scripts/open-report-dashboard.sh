#!/bin/bash
# Launch the research report dashboard. Starts the server if not running, then opens browser.

if curl -s http://localhost:3200/health > /dev/null 2>&1; then
  echo 'Dashboard already running'
else
  echo 'Starting dashboard server...'
  cd "$(dirname "$0")/.." && npx ts-node src/report-dashboard/server.ts &
  sleep 2
fi
open http://localhost:3200
