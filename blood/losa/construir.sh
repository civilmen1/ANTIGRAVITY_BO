#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$HOME/.blood/bin:$PATH"
blood check
blood lint
blood test
mkdir -p salida
blood build --target wasm32-unknown-unknown --emit cdylib -o salida/panel.wasm
node tablas.test.js
