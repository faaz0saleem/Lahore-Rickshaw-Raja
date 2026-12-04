#!/bin/bash
# Download one original model from Sketchfab as .glb.  Needs your own API token (sketchfab.com > Settings > Password & API).
# usage: SKETCHFAB_TOKEN=... ./sketchfab_download.sh <name> <model uid>      (uids are listed in ATTRIBUTION.md)
set -euo pipefail
n=$1; u=$2; : "${SKETCHFAB_TOKEN:?set SKETCHFAB_TOKEN}"
url=$(curl -sf -H "Authorization: Token $SKETCHFAB_TOKEN" "https://api.sketchfab.com/v3/models/$u/download" | python3 -c "import json,sys; print(json.load(sys.stdin)['glb']['url'])")
curl -sf -o "$n.glb" "$url" && echo "$n.glb: $(wc -c < "$n.glb") bytes"
