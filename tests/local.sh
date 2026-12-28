#!/bin/sh
set -eu
npm ci
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r tests/requirements.txt
python3 -m playwright install chromium --no-shell
npm run qa:full
