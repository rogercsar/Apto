#!/bin/sh
set -e

# ✅ SECURITY: Set Python path for proper module resolution
export PYTHONPATH=/app:$PYTHONPATH

# Normalize working directory
cd /app

# If arguments were provided (from docker-compose command), run them
if [ "$#" -gt 0 ]; then
	exec "$@"
fi

# Default: start the Flask app using module syntax (required for relative imports)
# This ensures Python can find the 'src' package
exec python -m src.main

