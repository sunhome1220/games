#!/usr/bin/env bash
# 產生 midway/vendor/three.min.js：完整 Three.js＋天空（Sky）＋合併幾何工具，打包成全域變數 THREE（一般 script，file:// 也能開）
# 用法：bash midway/tools/build_three.sh [three 版本，預設 0.186.1]   需要 node、npm 與網路
set -euo pipefail
VER=${1:-0.186.1}; HERE=$(cd "$(dirname "$0")/.." && pwd); TMP=$(mktemp -d); cd "$TMP"
npm pack "three@$VER" >/dev/null 2>&1 && tar xzf three-*.tgz && npm i esbuild >/dev/null 2>&1
cat > entry.js <<'JS'
export * from 'three';
export { Sky } from './package/examples/jsm/objects/Sky.js';
export * as BufferGeometryUtils from './package/examples/jsm/utils/BufferGeometryUtils.js';
JS
./node_modules/.bin/esbuild entry.js --bundle --minify --format=iife --global-name=THREE --alias:three=./package/build/three.module.js --outfile="$HERE/vendor/three.min.js"
cp package/LICENSE "$HERE/vendor/three.LICENSE"; echo "three@$VER → vendor/three.min.js"
