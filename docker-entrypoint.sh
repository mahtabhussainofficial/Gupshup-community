#!/bin/sh
# Runs inside the container on every start:
#   1. bring the database schema up to date (safe to repeat: does nothing if already current)
#   2. start the web server
set -e

alembic upgrade head

# --proxy-headers: trust X-Forwarded-* from Azure's / Nginx's reverse proxy, so the app
# knows the original request used https.
# WEB_CONCURRENCY lets you raise the number of worker processes without rebuilding the
# image. Keep it at 1 unless you have checked memory and database connections: each
# worker opens its own connection pool.
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" \
     --workers "${WEB_CONCURRENCY:-1}" \
     --proxy-headers --forwarded-allow-ips='*'
