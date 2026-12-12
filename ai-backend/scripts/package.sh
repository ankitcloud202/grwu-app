#!/usr/bin/env bash
# Builds ai-backend/dist/agent.zip for AgentCore Runtime direct code deployment.
# AgentCore runs arm64 Linux, so wheels are fetched for aarch64-manylinux2014 / CPython 3.13.
set -euo pipefail
cd "$(dirname "$0")/.."

rm -rf dist/build dist/agent.zip
mkdir -p dist/build

# -o and --color never: a redirect can carry colour codes (uv colours output for AI agents and some terminals).
uv export --no-dev --no-hashes --format requirements-txt --color never -o dist/requirements.txt
uv pip install \
  --python-platform aarch64-manylinux2014 \
  --python-version 3.13 \
  --target dist/build \
  --only-binary=:all: \
  -r dist/requirements.txt

cp main.py dist/build/
chmod -R a+rX dist/build
(cd dist/build && zip -qr ../agent.zip .)
echo "Built ai-backend/dist/agent.zip ($(du -h dist/agent.zip | cut -f1))"
