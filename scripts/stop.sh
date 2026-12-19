#!/usr/bin/env bash
# =============================================================================
# STACKSPLIT – macOS Safe Shutdown Script
# Gracefully stops React/Vite frontend, FastAPI backend, and PostgreSQL.
# =============================================================================

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PGDATA_DIR="$ROOT_DIR/.pgdata"
PID_DIR="$ROOT_DIR/.pids"

info()  { printf "\033[1;34m[INFO]\033[0m  %s\n" "$1"; }
ok()    { printf "\033[1;32m[OK]\033[0m    %s\n" "$1"; }
warn()  { printf "\033[1;33m[WARN]\033[0m  %s\n" "$1"; }

stop_by_pidfile() {
  local name="$1"
  local pid_file="$2"
  local fallback_port="$3"

  if [ -f "$pid_file" ]; then
    local pid
    pid="$(cat "$pid_file")"
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      info "Stopping $name (PID $pid)..."
      # Terminate child processes (e.g., vite spawned by npm) and parent cleanly
      pkill -TERM -P "$pid" 2>/dev/null || true
      kill -TERM "$pid" 2>/dev/null || true

      for _ in $(seq 1 15); do
        if ! kill -0 "$pid" 2>/dev/null; then
          break
        fi
        sleep 0.3
      done

      if kill -0 "$pid" 2>/dev/null; then
        warn "$name did not exit cleanly; sending SIGKILL..."
        pkill -KILL -P "$pid" 2>/dev/null || true
        kill -KILL "$pid" 2>/dev/null || true
      fi
      ok "$name stopped."
    else
      info "$name PID ($pid) is no longer running."
    fi
    rm -f "$pid_file"
  fi

  # Clean up any lingering listener still holding the STACKSPLIT dev port
  if command -v lsof >/dev/null 2>&1; then
    local lingering
    lingering="$(lsof -tiTCP:"$fallback_port" -sTCP:LISTEN 2>/dev/null || true)"
    if [ -n "$lingering" ]; then
      info "Stopping lingering $name listener on port $fallback_port (PID: $lingering)..."
      # shellcheck disable=SC2086
      kill -TERM $lingering 2>/dev/null || true
      sleep 0.5
      ok "Port $fallback_port released."
    fi
  fi
}

echo "====================================================================="
echo "  STACKSPLIT – Stopping Services Safely"
echo "====================================================================="

# 1. Stop React Frontend (port 5173)
stop_by_pidfile "React Frontend" "$PID_DIR/frontend.pid" 5173

# 2. Stop FastAPI Backend (port 8000)
stop_by_pidfile "FastAPI Backend" "$PID_DIR/backend.pid" 8000

# 3. Stop PostgreSQL (local .pgdata and/or Docker Compose stacksplit_postgres)
PG_STOPPED=false
if [ -f "$PGDATA_DIR/postmaster.pid" ] && command -v pg_ctl >/dev/null 2>&1; then
  info "Stopping local PostgreSQL cluster ($PGDATA_DIR)..."
  if pg_ctl -D "$PGDATA_DIR" stop -m fast >/dev/null 2>&1; then
    ok "Local PostgreSQL stopped safely."
    PG_STOPPED=true
  else
    warn "Local PostgreSQL was already stopped or could not be stopped via pg_ctl."
  fi
fi

if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  if [ -n "$(docker ps --filter 'name=^/stacksplit_postgres$' --filter 'status=running' -q 2>/dev/null)" ]; then
    info "Stopping Docker Compose PostgreSQL container (stacksplit_postgres)..."
    if (cd "$ROOT_DIR" && docker compose stop postgres) >/dev/null 2>&1; then
      ok "Docker PostgreSQL container stopped safely."
      PG_STOPPED=true
    else
      warn "Could not stop Docker PostgreSQL container."
    fi
  fi
fi

if [ "$PG_STOPPED" = false ]; then
  info "No STACKSPLIT-managed PostgreSQL instance detected as running."
fi

rm -f "$PID_DIR/postgres.mode"

echo "====================================================================="
echo "  All STACKSPLIT services stopped cleanly."
echo "====================================================================="
