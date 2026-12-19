#!/usr/bin/env bash
# =============================================================================
# STACKSPLIT – macOS One-Command Startup Script
# Starts PostgreSQL (port 5434), FastAPI Backend (port 8000), and React/Vite
# Frontend (port 5173) with dependency checks, health verification, and logs.
# =============================================================================

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
PGDATA_DIR="$ROOT_DIR/.pgdata"
LOG_DIR="$ROOT_DIR/.logs"
PID_DIR="$ROOT_DIR/.pids"

PG_HOST="${POSTGRES_HOST:-127.0.0.1}"
PG_PORT="${POSTGRES_PORT:-5434}"
BACKEND_PORT=8000
FRONTEND_PORT=5173

mkdir -p "$LOG_DIR" "$PID_DIR"

info()  { printf "\033[1;34m[INFO]\033[0m  %s\n" "$1"; }
ok()    { printf "\033[1;32m[OK]\033[0m    %s\n" "$1"; }
warn()  { printf "\033[1;33m[WARN]\033[0m  %s\n" "$1"; }
fail()  { printf "\033[1;31m[ERROR]\033[0m %s\n" "$1" >&2; exit 1; }

wait_for_url() {
  local url="$1"
  local label="$2"
  local log_file="$3"
  local max_attempts="${4:-30}"
  local attempt=1

  while [ "$attempt" -le "$max_attempts" ]; do
    if curl -fsS "$url" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
    attempt=$((attempt + 1))
  done

  warn "$label failed to respond at $url after ${max_attempts}s. Recent log output:"
  if [ -f "$log_file" ]; then
    tail -n 40 "$log_file" >&2 || true
  fi
  fail "$label startup failed. Inspect $log_file for full details."
}

echo "====================================================================="
echo "  STACKSPLIT – Starting Municipal Water-Tanker Booking Portal"
echo "====================================================================="

# -----------------------------------------------------------------------------
# 1. Dependency & Environment Checks
# -----------------------------------------------------------------------------
info "Checking required tools and project environment..."

command -v python3 >/dev/null 2>&1 || fail "python3 is not installed."
command -v node    >/dev/null 2>&1 || fail "node is not installed."
command -v npm     >/dev/null 2>&1 || fail "npm is not installed."
command -v curl    >/dev/null 2>&1 || fail "curl is not installed."

if [ ! -f "$ROOT_DIR/.env" ]; then
  if [ -f "$ROOT_DIR/.env.example" ]; then
    warn ".env not found — copying .env.example to .env for local development."
    cp "$ROOT_DIR/.env.example" "$ROOT_DIR/.env"
  else
    fail "Neither .env nor .env.example was found in $ROOT_DIR."
  fi
fi

# Load .env safely for port/user variables
set -a
# shellcheck disable=SC1091
source "$ROOT_DIR/.env"
set +a
PG_HOST="${POSTGRES_HOST:-127.0.0.1}"
PG_PORT="${POSTGRES_PORT:-5434}"

if [ ! -x "$BACKEND_DIR/.venv/bin/python" ]; then
  fail "Backend virtualenv missing at $BACKEND_DIR/.venv. Run: cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt"
fi

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  fail "Frontend dependencies missing at $FRONTEND_DIR/node_modules. Run: cd frontend && npm install"
fi

ok "Dependencies and .env verified."

# -----------------------------------------------------------------------------
# 2. Start PostgreSQL (Port 5434 – Docker Compose preferred, local pg_ctl fallback)
# -----------------------------------------------------------------------------
info "Checking PostgreSQL on ${PG_HOST}:${PG_PORT}..."

if command -v pg_isready >/dev/null 2>&1 && pg_isready -h "$PG_HOST" -p "$PG_PORT" >/dev/null 2>&1; then
  ok "PostgreSQL is already running on ${PG_HOST}:${PG_PORT}."
elif command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  info "Starting PostgreSQL via Docker Compose (stacksplit_postgres)..."
  (cd "$ROOT_DIR" && docker compose up -d) >>"$LOG_DIR/postgres.log" 2>&1 \
    || fail "docker compose up -d failed. Check $LOG_DIR/postgres.log"
  echo "docker" >"$PID_DIR/postgres.mode"

  for _ in $(seq 1 30); do
    if command -v pg_isready >/dev/null 2>&1 && pg_isready -h "$PG_HOST" -p "$PG_PORT" >/dev/null 2>&1; then
      break
    fi
    if docker exec stacksplit_postgres pg_isready -U "${POSTGRES_USER:-stacksplit}" -d "${POSTGRES_DB:-stacksplit_db}" >/dev/null 2>&1; then
      break
    fi
    sleep 1
  done
  docker exec stacksplit_postgres pg_isready -U "${POSTGRES_USER:-stacksplit}" -d "${POSTGRES_DB:-stacksplit_db}" >/dev/null 2>&1 \
    || fail "Docker PostgreSQL container did not become ready. Check $LOG_DIR/postgres.log"

  # Ensure isolated test database exists inside the container
  docker exec stacksplit_postgres psql -U "${POSTGRES_USER:-stacksplit}" -d "${POSTGRES_DB:-stacksplit_db}" \
    -tc "SELECT 1 FROM pg_database WHERE datname='stacksplit_test_db'" | grep -q 1 \
    || docker exec stacksplit_postgres psql -U "${POSTGRES_USER:-stacksplit}" -d "${POSTGRES_DB:-stacksplit_db}" \
      -c "CREATE DATABASE stacksplit_test_db;" >/dev/null
  ok "Docker PostgreSQL container started and healthy on ${PG_HOST}:${PG_PORT}."
elif command -v pg_ctl >/dev/null 2>&1 && command -v initdb >/dev/null 2>&1; then
  if [ ! -d "$PGDATA_DIR" ]; then
    info "Initializing local PostgreSQL cluster at $PGDATA_DIR..."
    initdb -D "$PGDATA_DIR" -U postgres --auth=trust --encoding=UTF8 >"$LOG_DIR/postgres-init.log" 2>&1 \
      || fail "initdb failed. Check $LOG_DIR/postgres-init.log"
  fi
  info "Starting local PostgreSQL cluster on port ${PG_PORT}..."
  pg_ctl -D "$PGDATA_DIR" -l "$LOG_DIR/postgres.log" -o "-p ${PG_PORT} -k /tmp" start >/dev/null 2>&1 \
    || fail "pg_ctl start failed. Check $LOG_DIR/postgres.log"
  echo "local" >"$PID_DIR/postgres.mode"

  for _ in $(seq 1 20); do
    if pg_isready -h "$PG_HOST" -p "$PG_PORT" >/dev/null 2>&1; then
      break
    fi
    sleep 0.5
  done
  pg_isready -h "$PG_HOST" -p "$PG_PORT" >/dev/null 2>&1 \
    || fail "PostgreSQL did not become ready. Check $LOG_DIR/postgres.log"

  psql -h "$PG_HOST" -p "$PG_PORT" -U postgres -tc "SELECT 1 FROM pg_roles WHERE rolname='${POSTGRES_USER:-stacksplit}'" \
    | grep -q 1 || psql -h "$PG_HOST" -p "$PG_PORT" -U postgres -c \
    "CREATE ROLE ${POSTGRES_USER:-stacksplit} WITH LOGIN PASSWORD '${POSTGRES_PASSWORD:-stacksplit_dev_pass}' CREATEDB;" >/dev/null
  psql -h "$PG_HOST" -p "$PG_PORT" -U postgres -tc "SELECT 1 FROM pg_database WHERE datname='${POSTGRES_DB:-stacksplit_db}'" \
    | grep -q 1 || psql -h "$PG_HOST" -p "$PG_PORT" -U postgres -c \
    "CREATE DATABASE ${POSTGRES_DB:-stacksplit_db} OWNER ${POSTGRES_USER:-stacksplit};" >/dev/null
  psql -h "$PG_HOST" -p "$PG_PORT" -U postgres -tc "SELECT 1 FROM pg_database WHERE datname='stacksplit_test_db'" \
    | grep -q 1 || psql -h "$PG_HOST" -p "$PG_PORT" -U postgres -c \
    "CREATE DATABASE stacksplit_test_db OWNER ${POSTGRES_USER:-stacksplit};" >/dev/null

  ok "Local PostgreSQL started on ${PG_HOST}:${PG_PORT}."
else
  fail "PostgreSQL is not running on ${PG_HOST}:${PG_PORT}, and neither a running Docker daemon nor local pg_ctl is available."
fi

# -----------------------------------------------------------------------------
# 3. Ensure Database Tables & Seed Data (Idempotent)
# -----------------------------------------------------------------------------
info "Ensuring database schema and seed data (idempotent)..."
(cd "$BACKEND_DIR" && .venv/bin/python -m app.seed) >>"$LOG_DIR/seed.log" 2>&1 \
  || fail "Database seed failed. Check $LOG_DIR/seed.log"
ok "Database schema and seed data verified."

# -----------------------------------------------------------------------------
# 4. Start FastAPI Backend (Port 8000)
# -----------------------------------------------------------------------------
if curl -fsS "http://127.0.0.1:${BACKEND_PORT}/api/health" >/dev/null 2>&1; then
  ok "FastAPI backend is already running on http://127.0.0.1:${BACKEND_PORT}."
else
  info "Starting FastAPI backend on http://127.0.0.1:${BACKEND_PORT}..."
  (
    cd "$BACKEND_DIR"
    nohup .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port "$BACKEND_PORT" \
      </dev/null >"$LOG_DIR/backend.log" 2>&1 &
    echo $! >"$PID_DIR/backend.pid"
  )
  wait_for_url "http://127.0.0.1:${BACKEND_PORT}/api/health" "FastAPI backend" "$LOG_DIR/backend.log" 25
  ok "FastAPI backend healthy (PID $(cat "$PID_DIR/backend.pid"))."
fi

# -----------------------------------------------------------------------------
# 5. Start React / Vite Frontend (Port 5173)
# -----------------------------------------------------------------------------
if curl -fsS "http://localhost:${FRONTEND_PORT}" >/dev/null 2>&1; then
  ok "React frontend is already running on http://localhost:${FRONTEND_PORT}."
else
  info "Starting React (Vite) frontend on http://localhost:${FRONTEND_PORT}..."
  (
    cd "$FRONTEND_DIR"
    nohup npm run dev -- --host localhost --port "$FRONTEND_PORT" \
      </dev/null >"$LOG_DIR/frontend.log" 2>&1 &
    echo $! >"$PID_DIR/frontend.pid"
  )
  wait_for_url "http://localhost:${FRONTEND_PORT}" "React frontend" "$LOG_DIR/frontend.log" 25
  ok "React frontend healthy (PID $(cat "$PID_DIR/frontend.pid"))."
fi

echo ""
echo "====================================================================="
echo "  STACKSPLIT is running!"
echo "---------------------------------------------------------------------"
echo "  Frontend Portal : http://localhost:${FRONTEND_PORT}"
echo "  Backend API     : http://127.0.0.1:${BACKEND_PORT}"
echo "  Swagger Docs    : http://127.0.0.1:${BACKEND_PORT}/docs"
echo "  Health Check    : http://127.0.0.1:${BACKEND_PORT}/api/health"
echo "---------------------------------------------------------------------"
echo "  Logs directory  : $LOG_DIR"
echo "  Stop services   : ./scripts/stop.sh"
echo "====================================================================="
