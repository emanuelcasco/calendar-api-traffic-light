#!/usr/bin/env bash
set -euo pipefail

# ── Configuration ─────────────────────────────────────────────
DEPLOY_HOST="${DEPLOY_HOST:-}"
DEPLOY_PATH="${DEPLOY_PATH:-~/calendar-api}"
DEPLOY_PORT="${DEPLOY_PORT:-3100}"
HEALTH_TIMEOUT=30
# ──────────────────────────────────────────────────────────────

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BOLD='\033[1m'
RESET='\033[0m'

info()  { printf "${BOLD}▸ %s${RESET}\n" "$*"; }
ok()    { printf "${GREEN}✔ %s${RESET}\n" "$*"; }
warn()  { printf "${YELLOW}⚠ %s${RESET}\n" "$*"; }
fail()  { printf "${RED}✖ %s${RESET}\n" "$*"; exit 1; }

usage() {
  cat <<EOF
Usage: $0 [options]

Deploy calendar-api to a remote host via SSH + Docker Compose.

Options:
  -h, --host HOST    SSH destination (e.g. user@192.168.1.50)
  -p, --path PATH    Remote deploy path (default: ~/calendar-api)
  -e, --env FILE     Also sync a .env file (e.g. .env)
      --help         Show this help

Environment variables:
  DEPLOY_HOST        Same as --host
  DEPLOY_PATH        Same as --path
  DEPLOY_PORT        Port for health check (default: 3100)

Examples:
  $0 --host mac@192.168.1.50
  $0 --host mac@192.168.1.50 --env .env
  DEPLOY_HOST=mac@mini $0
EOF
  exit 0
}

SYNC_ENV=""

while [[ $# -gt 0 ]]; do
  case $1 in
    -h|--host) DEPLOY_HOST="$2"; shift 2 ;;
    -p|--path) DEPLOY_PATH="$2"; shift 2 ;;
    -e|--env)  SYNC_ENV="$2";    shift 2 ;;
    --help)    usage ;;
    *) fail "Unknown option: $1" ;;
  esac
done

[[ -z "$DEPLOY_HOST" ]] && fail "Missing host. Use --host or set DEPLOY_HOST."

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# ── Preflight checks ─────────────────────────────────────────
info "Checking SSH connection to ${DEPLOY_HOST}..."
ssh -o ConnectTimeout=5 "$DEPLOY_HOST" "true" || fail "Cannot reach ${DEPLOY_HOST} via SSH."
ok "SSH OK"

info "Checking Docker on remote..."
ssh "$DEPLOY_HOST" "bash -lc 'docker info > /dev/null 2>&1'" || fail "Docker is not running on ${DEPLOY_HOST}."
ok "Docker OK"

# ── Local build ───────────────────────────────────────────────
info "Building TypeScript locally..."
(cd "${REPO_ROOT}" && npm run build) || fail "Local build failed."
ok "Build OK"

# ── Sync files ────────────────────────────────────────────────
info "Syncing project to ${DEPLOY_HOST}:${DEPLOY_PATH}..."

rsync -az --delete \
  --exclude node_modules \
  --exclude .DS_Store \
  --exclude .git \
  --exclude .env \
  "${REPO_ROOT}/" "${DEPLOY_HOST}:${DEPLOY_PATH}/"

ok "Files synced"

if [[ -n "$SYNC_ENV" ]]; then
  [[ -f "$SYNC_ENV" ]] || fail ".env file not found: ${SYNC_ENV}"
  info "Syncing ${SYNC_ENV}..."
  rsync -az "$SYNC_ENV" "${DEPLOY_HOST}:${DEPLOY_PATH}/.env"
  ok ".env synced"
fi

# ── Build & restart ───────────────────────────────────────────
info "Building and restarting containers..."

ssh "$DEPLOY_HOST" "bash -lc 'cd ${DEPLOY_PATH} && docker compose up -d --build --remove-orphans'" \
  || fail "Docker compose failed."

ok "Containers started"

# ── Health check ──────────────────────────────────────────────
info "Waiting for health check (up to ${HEALTH_TIMEOUT}s)..."

elapsed=0
while (( elapsed < HEALTH_TIMEOUT )); do
  if ssh "$DEPLOY_HOST" "curl -sf http://localhost:${DEPLOY_PORT}/health" > /dev/null 2>&1; then
    ok "Health check passed"
    echo ""
    printf "${GREEN}${BOLD}Deployed to ${DEPLOY_HOST}:${DEPLOY_PORT}${RESET}\n"
    exit 0
  fi
  sleep 2
  elapsed=$((elapsed + 2))
done

warn "Health check timed out. Showing recent logs:"
ssh "$DEPLOY_HOST" "bash -lc 'cd ${DEPLOY_PATH} && docker compose logs --tail=30'"
fail "Deploy may have failed — check logs above."
