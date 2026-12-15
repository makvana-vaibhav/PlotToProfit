#!/usr/bin/env bash
# Runs every .sql file of one folder (or one .sql file) against a SQL Server database,
# in numeric filename order.
# Run the folders in this order on a new database:
#   ./deploy.sh Tables  ->  ./deploy.sh Functions  ->  ./deploy.sh Procedures  ->  ./deploy.sh SampleData/1_InsertMasterData.sql
# On the server, run only SampleData/1: SampleData/2 and 3 are the demo project and quotation, for local testing.
# Re-run ./deploy.sh Procedures (and Functions) any time - they use CREATE OR ALTER.
# Tables and SampleData are meant to run only once on an empty database.
# For the local Docker database, setup-local.sh does all of this in one go.
#
# Usage:
#   ./deploy.sh <Folder | Folder/file.sql> -S <server[,port]> -d <database> -U <user> -P <password>
# Connection details can also come from SQLCMD_SERVER, SQLCMD_DATABASE, SQLCMD_USER, SQLCMD_PASSWORD.
#
# Example:
#   ./deploy.sh Procedures -S localhost -d PlotToProfitDB -U SA -P 'YourPassword'

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

FOLDER="${1:-}"
if [ -z "$FOLDER" ] || [[ "$FOLDER" == -* ]]; then
  echo "Usage: $0 <Tables|Functions|Procedures|SampleData|Folder/file.sql> -S <server> -d <database> -U <user> -P <password>" >&2
  exit 1
fi
shift
# One file (SampleData/1_InsertMasterData.sql) or a whole folder.
ONE_FILE=""
if [ -f "$SCRIPT_DIR/$FOLDER" ] && [[ "$FOLDER" == *.sql ]]; then
  ONE_FILE="$(basename "$FOLDER")"
  FOLDER="$(dirname "$FOLDER")"
fi
DIR="$SCRIPT_DIR/$FOLDER"
[ -d "$DIR" ] || { echo "Folder not found: $DIR" >&2; exit 1; }

SERVER="${SQLCMD_SERVER:-}"
DATABASE="${SQLCMD_DATABASE:-}"
USERNAME="${SQLCMD_USER:-}"
PASSWORD="${SQLCMD_PASSWORD:-}"

while getopts "S:d:U:P:" opt; do
  case "$opt" in
    S) SERVER="$OPTARG" ;;
    d) DATABASE="$OPTARG" ;;
    U) USERNAME="$OPTARG" ;;
    P) PASSWORD="$OPTARG" ;;
    *) echo "Usage: $0 <Folder> -S <server> -d <database> -U <user> -P <password>"; exit 1 ;;
  esac
done

if [ -z "$SERVER" ]; then read -rp "Server (e.g. localhost or host,port): " SERVER; fi
if [ -z "$DATABASE" ]; then read -rp "Database [PlotToProfitDB]: " DATABASE; DATABASE="${DATABASE:-PlotToProfitDB}"; fi
if [ -z "$USERNAME" ]; then read -rp "Username [SA]: " USERNAME; USERNAME="${USERNAME:-SA}"; fi
if [ -z "$PASSWORD" ]; then read -rsp "Password: " PASSWORD; echo; fi

if ! command -v sqlcmd >/dev/null 2>&1; then
  echo "sqlcmd not found. Install it first (e.g. 'brew install sqlcmd')." >&2
  exit 1
fi

# Sort by the leading number of each filename (1_, 2_, ..., 10_) so 2_ runs before 10_.
FILES=()
if [ -n "$ONE_FILE" ]; then
  FILES=("$ONE_FILE")
else
  while IFS= read -r line; do
    FILES+=("$line")
  done < <(find "$DIR" -maxdepth 1 -name "*.sql" -print0 | xargs -0 -n1 basename | sort -t_ -k1,1n)
fi

if [ "${#FILES[@]}" -eq 0 ]; then
  echo "No .sql files found in $DIR" >&2
  exit 1
fi

echo "Running ${#FILES[@]} files from $FOLDER on [$DATABASE] at [$SERVER] as [$USERNAME]..."
echo

LOG="$(mktemp)"
for file in "${FILES[@]}"; do
  printf '%-45s ' "$file"
  # -I turns QUOTED_IDENTIFIER on (sqlcmd turns it off by default). SQL Server needs it on for the
  # computed columns (MaterialPurchases.Amount, Attendance.WageEarned), and every procedure that
  # writes to those tables keeps the setting it was created with.
  # The file is passed by name from inside its folder: Windows sqlcmd reads "/Users/..." in a
  # full path as its /U option.
  if (cd "$DIR" && sqlcmd -S "$SERVER" -d "$DATABASE" -U "$USERNAME" -P "$PASSWORD" -C -I -b -i "$file") >"$LOG" 2>&1; then
    echo "OK"
  else
    echo "FAILED"
    echo "----- output -----"
    cat "$LOG"
    echo "-------------------"
    rm -f "$LOG"
    exit 1
  fi
done
rm -f "$LOG"

echo
echo "All ${#FILES[@]} files in $FOLDER ran successfully."
