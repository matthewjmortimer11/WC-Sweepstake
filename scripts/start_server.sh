#!/bin/sh
set -eu

python scripts/db_upgrade.py

if [ "${PARTY_ENABLED:-0}" = "1" ] && [ -n "${PARTY_SEED_EVENT:-}" ]; then
    python -m party.seed --event "$PARTY_SEED_EVENT" --if-missing
fi

exec uvicorn main:app --host 0.0.0.0 --port "${PORT:-8080}" --workers "${WEB_CONCURRENCY:-1}"
