#!/usr/bin/env bash
# Neon CLI against this site's project.
#   neon.sh sql [neon psql flags] < query.sql   SQL in a session that starts read-only
#   neon.sh <any neon command>                  passed through unchanged
# NEON_API_KEY and NEON_PROJECT_ID come from the environment, or else from the `kp` vault.
set -euo pipefail
# MSYS_NO_PATHCONV: Git Bash would turn `api /projects` into a Windows path.
export NO_COLOR=1 MSYS_NO_PATHCONV=1

native() { if command -v cygpath >/dev/null; then cygpath -m "$1"; else printf '%s' "$1"; fi; }

vault=()
[[ -n "${NEON_API_KEY:-}" ]] || vault=(kp run -f "$(native "$HOME/.config/kp/neon.env.kp")" --)

if [[ "${1:-}" != sql ]]; then
  "${vault[@]}" neon "$@"
  exit
fi
shift

# From a file, not `-c`: the quotes in "User" do not survive the Windows shims.
query=$(mktemp)
trap 'rm -f "$query"' EXIT
{ echo 'SET default_transaction_read_only = on;' && cat; } >"$query"
"${vault[@]}" neon psql "$@" -- -X -q -v ON_ERROR_STOP=1 -f "$(native "$query")"
