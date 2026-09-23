#!/usr/bin/env sh
set -u
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo 'Install Node.js 22 or newer first.'; exit 1; }
if [ ! -f node_modules/three/build/three.module.js ] || [ ! -f node_modules/@dimforge/rapier3d-compat/rapier.es.js ]; then
  npm install --ignore-scripts --no-audit --no-fund || echo '3D dependencies unavailable; launching the mathematical Canvas preview.'
fi
node scripts/serve.mjs --open
