#!/usr/bin/env bash
# Sets up the LOCAL database in Docker in one go: starts SQL Server, creates PlotToProfitDB,
# then runs Tables, Functions, Procedures and every SampleData file (master data and the two demo projects).
# sqlcmd runs inside the container, so nothing needs installing on this computer except Docker.
# Never use this on the server: the demo projects and their logins are for local testing only.
#
# Usage (from any folder, in Git Bash on Windows or the terminal on a Mac):
#   ./PlotToProfitDB/setup-local.sh           first time
#   ./PlotToProfitDB/setup-local.sh --reset   delete the local database and build it again

set -euo pipefail

# Git Bash would turn /opt/... and /scripts/... into Windows paths before docker sees them.
export MSYS_NO_PATHCONV=1

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONTAINER=plottoprofit-sqlserver
SA_PASSWORD='PlotToProfit@Local1'
RESET=0
[ "${1:-}" = "--reset" ] && RESET=1

# -I turns QUOTED_IDENTIFIER on, which the computed columns need (see deploy.sh).
sql() {
  docker exec "$CONTAINER" /opt/mssql-tools18/bin/sqlcmd -S localhost -U SA -P "$SA_PASSWORD" -C -I -b "$@"
}

echo "Starting SQL Server ($CONTAINER, port 1434)..."
docker compose -f "$SCRIPT_DIR/docker-compose.yml" up -d

printf 'Waiting for SQL Server to accept logins'
for _ in $(seq 1 60); do
  if [ "$(docker inspect -f '{{.State.Health.Status}}' "$CONTAINER" 2>/dev/null)" = "healthy" ]; then break; fi
  printf '.'; sleep 2
done
echo
[ "$(docker inspect -f '{{.State.Health.Status}}' "$CONTAINER")" = "healthy" ] || { echo "SQL Server did not start. Check: docker logs $CONTAINER" >&2; exit 1; }

EXISTS=$(sql -h -1 -W -Q "SET NOCOUNT ON; SELECT CASE WHEN DB_ID('PlotToProfitDB') IS NULL THEN 0 ELSE 1 END" | tr -d '[:space:]')
if [ "$EXISTS" = "1" ]; then
  if [ "$RESET" = "1" ]; then
    echo "Deleting the old local PlotToProfitDB..."
    sql -Q "ALTER DATABASE PlotToProfitDB SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE PlotToProfitDB;"
  else
    echo "PlotToProfitDB already exists. Run with --reset to build it again from scratch," >&2
    echo "or run ./deploy.sh Procedures to update only the procedures." >&2
    exit 1
  fi
fi

printf '%-42s ' "CreateDatabase.sql"
if out=$(sql -i /scripts/CreateDatabase.sql 2>&1); then echo "OK"; else echo "FAILED"; echo "$out"; exit 1; fi

# Each folder in order; files in numeric order (1_, 2_, ..., 10_).
for folder in Tables Functions Procedures SampleData; do
  echo "$folder"
  for file in $(ls "$SCRIPT_DIR/$folder" | grep '\.sql$' | sort -t_ -k1,1n); do
    printf '  %-40s ' "$file"
    if out=$(sql -d PlotToProfitDB -i "/scripts/$folder/$file" 2>&1); then
      echo "OK"
    else
      echo "FAILED"; echo "$out"; exit 1
    fi
  done
done

echo
echo "Done. Local database: localhost,1434  user SA  password $SA_PASSWORD"
echo "Logins: Builder 9999999999 / Builder@123    Accountant 7777777777 / Accountant@123    Supervisor 8888888888 / Supervisor@123"
