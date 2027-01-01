#!/bin/bash
# Stop hook: typecheck server/ and client/, and send Claude back to work if either fails.
# Exit code 2 blocks the stop, and stderr is what Claude sees.

# Use the worktree Claude is in, or the project directory if it is outside the repository.
root=$(git rev-parse --show-toplevel 2>/dev/null)
[ -f "$root/server/tsconfig.json" ] || root=$CLAUDE_PROJECT_DIR

typecheck() {
  cd "$root/$1" || return 1
  # Call the local compiler directly: npx would download an unrelated "tsc" package.
  if [ ! -x node_modules/.bin/tsc ]; then
    echo "Typecheck skipped for $1/: dependencies are not installed."
    return 0
  fi
  node_modules/.bin/tsc --noEmit --pretty false --incremental \
    --tsBuildInfoFile node_modules/.cache/typecheck.tsbuildinfo
}

server_log=$(mktemp) && client_log=$(mktemp) || exit 1
trap 'rm -f "$server_log" "$client_log"' EXIT

typecheck server >"$server_log" 2>&1 & server_pid=$!
typecheck client >"$client_log" 2>&1 & client_pid=$!
wait "$server_pid"; server_status=$?
wait "$client_pid"; client_status=$?

[ "$server_status" -eq 0 ] && [ "$client_status" -eq 0 ] && exit 0

{
  echo "Typecheck failed. Fix the errors below before finishing."
  [ "$server_status" -eq 0 ] || { echo "== server/"; head -40 "$server_log"; }
  [ "$client_status" -eq 0 ] || { echo "== client/"; head -40 "$client_log"; }
} >&2
exit 2
