#!/bin/sh
# Read-only host check. No cloud API, installs, credentials or provider calls.
set -eu
failed=0
need(){ if "$@" >/dev/null 2>&1; then printf 'PASS %s\n' "$*"; else printf 'FAIL %s\n' "$*"; failed=1; fi; }
printf 'OS: %s\nArchitecture: %s\n' "$(uname -s)" "$(uname -m)"
need test "$(uname -s)" = Linux
need test "$(ps -p 1 -o comm=)" = systemd
need /usr/local/bin/node -e 'if (+process.versions.node.split(".")[0] < 24) process.exit(1); require("node:sqlite")'
need command -v tailscale
need command -v curl
need command -v systemctl
need test -f /sys/fs/cgroup/cgroup.controllers
printf '\nMemory (MiB):\n'
free -m || true
printf '\nFilesystem capacity:\n'
df -h / /var/lib 2>/dev/null || true
printf '\nLoopback binding after install (expected 127.0.0.1:8787 only):\n'
ss -ltn '( sport = :8787 )' 2>/dev/null || true
printf '\nAGY and Codex compatibility: not validated. No provider authentication permitted.\n'
printf 'Check free-resource eligibility, tailnet identity, ACLs, TLS, IP isolation and iPhone separately.\n'
exit "$failed"
