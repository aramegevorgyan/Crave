#!/usr/bin/env bash
set -euo pipefail
mkdir -p build
node_modules/.bin/esbuild backend/lambda.ts --bundle --minify --platform=node --target=node24 --outfile=build/index.js
(cd build && zip -q -X service.zip index.js)
node --import tsx infrastructure/main.ts
