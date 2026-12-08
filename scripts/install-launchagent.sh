#!/usr/bin/env bash
set -euo pipefail

LABEL="com.aaron.awl570"
PROJECT="$(cd "$(dirname "$0")/.." && pwd)"
NODE="$(command -v node)"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
UID_NUM="$(id -u)"

if [[ -z "$NODE" ]]; then
  echo "找不到 node，请先安装 Node.js 20+" >&2
  exit 1
fi

if [[ ! -f "$PROJECT/data/words.json" ]]; then
  echo "缺少 data/words.json，请先运行 npm run data" >&2
  exit 1
fi

mkdir -p "$HOME/Library/LaunchAgents" "$PROJECT/data"

cat > "$PLIST" <<PLIST_EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>$NODE</string>
    <string>$PROJECT/server/index.js</string>
  </array>
  <key>WorkingDirectory</key>
  <string>$PROJECT</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PORT</key>
    <string>8787</string>
    <key>HOST</key>
    <string>0.0.0.0</string>
    <key>APP_TZ</key>
    <string>Asia/Shanghai</string>
    <key>NODE_ENV</key>
    <string>production</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>ThrottleInterval</key>
  <integer>5</integer>
  <key>StandardOutPath</key>
  <string>$PROJECT/data/launchd.out.log</string>
  <key>StandardErrorPath</key>
  <string>$PROJECT/data/launchd.err.log</string>
</dict>
</plist>
PLIST_EOF

# Replace an existing copy if this is a reinstall.
launchctl bootout "gui/$UID_NUM/$LABEL" >/dev/null 2>&1 || true
launchctl enable "gui/$UID_NUM/$LABEL" >/dev/null 2>&1 || true
launchctl bootstrap "gui/$UID_NUM" "$PLIST"
launchctl kickstart -k "gui/$UID_NUM/$LABEL"

echo "已安装 LaunchAgent：$PLIST"
echo "服务地址："
sleep 1
curl -s --max-time 3 "http://127.0.0.1:8787/api/health" && echo
node -e '
const os=require("os");
for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
  for (const a of addrs || []) {
    if (a.family !== "IPv4" || a.internal) continue;
    if (a.address.startsWith("169.254.") || a.address.startsWith("198.18.")) continue;
    if (/^(bridge|vmnet|docker|veth)/i.test(name)) continue;
    if (/^utun/i.test(name) && !a.address.startsWith("100.")) continue;
    console.log(`  http://${a.address}:8787  (${name})`);
  }
}
'
