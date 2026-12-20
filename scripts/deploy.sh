#!/bin/sh
# ビルドして dist/ を Caddy のホストに送る。
# パイプだと tar の失敗が終了コードに出ないので、一時ファイルに固めてから送る。
set -eu

cd "$(dirname "$0")/.."

host=${DEPLOY_HOST:-root@192.168.0.201}

pnpm build

tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
# dash はシグナルで終わると EXIT の trap を実行しないので、exit を通す
trap 'exit 1' HUP INT TERM

tar -C dist -czf "$tmp" .
ssh "$host" 'mkdir -p /srv/agentsbot-dashboard && tar -C /srv/agentsbot-dashboard -xz --no-same-owner' <"$tmp"
