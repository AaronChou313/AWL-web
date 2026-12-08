#!/usr/bin/env bash
set -euo pipefail

LABEL="com.aaron.awl570"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
UID_NUM="$(id -u)"

launchctl bootout "gui/$UID_NUM/$LABEL" >/dev/null 2>&1 || true
rm -f "$PLIST"
echo "已停止并移除 $LABEL"
