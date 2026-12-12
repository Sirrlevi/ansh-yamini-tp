#!/usr/bin/env bash
# Runs the migration + RLS tests against a throwaway local PostgreSQL (no Docker, no Supabase CLI).
# CI runs the same script against a throwaway Postgres service (see .github/workflows/ci.yml).
# Usage: PGHOST=/tmp/pgsock PGPORT=54329 PGUSER=postgres scripts/test-db-offline.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=rls_test_$$
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
trap 'psql -q -d postgres -c "drop database if exists $DB" >/dev/null' EXIT
run() { psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$1" >/dev/null; }
run supabase/tests/00_supabase_stub.sql
for m in supabase/migrations/*.sql; do run "$m"; done
run supabase/tests/rls.test.sql
