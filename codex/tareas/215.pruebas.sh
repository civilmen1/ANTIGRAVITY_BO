#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 215.
set -uo pipefail
falla=0; export PATH="$HOME/.blood/bin:$PATH"
[ -d apps/frava-losa/node_modules ] || (cd apps/frava-losa && npm ci) > /tmp/losa-ci.log 2>&1 || falla=1
echo "== versión"; blood --version | grep -q '^blood 0\.0\.30 ' && echo "0 fallas" || { echo "FALLA versión de Blood"; falla=1; }
echo "== apps sin cambios"
# codex/ROLES.md: la base es la rama de trabajo
git diff --quiet origin/cl_lfg/exciting-allen-0yl9w5...HEAD -- apps web && git diff --quiet HEAD -- apps web && [ -z "$(git status --porcelain apps web)" ] && echo "0 fallas" || { echo "FALLA cambió apps o web"; falla=1; }
echo "== construir"; rm -rf blood/losa/salida; bash blood/losa/construir.sh > /tmp/blood.log 2>&1 && grep -E "^ok" /tmp/blood.log || { echo "FALLA construir"; tail -40 /tmp/blood.log; falla=1; }
git check-ignore -q blood/losa/salida/panel.wasm || { echo "FALLA salida no está ignorada"; falla=1; }
echo "== Blood frente a JavaScript"; node tools/validar_blood_losa.js || falla=1
[ -s blood/losa/LEEME.md ] || { echo "FALLA falta LEEME.md"; falla=1; }
exit $falla
