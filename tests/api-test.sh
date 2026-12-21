#!/usr/bin/env bash
# Runs the API tests (tests/api_test.py) against a running PlotToProfit API.
#
#   ./tests/api-test.sh                       # API on http://localhost:5041
#   API_URL=http://localhost:8080 ./tests/api-test.sh
#
# Don't run it at the same time as ui-smoke.mjs: both work in the demo builder's account.
# Needs Python 3 and nothing else. Exits with 1 if any check fails.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"

# On Windows "python3" can be a Microsoft Store shortcut that doesn't run, so check it works.
for py in python3 python; do
    if command -v "$py" >/dev/null 2>&1 && "$py" -c "import sys; sys.exit(sys.version_info < (3, 8))" >/dev/null 2>&1; then
        export PYTHONIOENCODING=utf-8   # the check names contain ₹
        exec "$py" "$DIR/api_test.py"
    fi
done

echo "Python 3.8 or newer is needed to run the API tests." >&2
exit 1
