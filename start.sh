#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
exec "$(command -v node)" server/index.js
