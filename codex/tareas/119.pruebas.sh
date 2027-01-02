#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 119. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
for app in zapata viga; do
  (cd apps/frava-$app && { [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; exit 1; }; }) || falla=1
done
cd apps/frava-muro
[ -d node_modules ] || npm ci > /tmp/muro-ci.log 2>&1 || { tail -20 /tmp/muro-ci.log; falla=1; }
echo "== frava-muro npm test";            npm test || falla=1
echo "== validar_muro.py (versión 1)";    python3 tools/validar_muro.py || falla=1
echo "== validar_muro_v2.py";             python3 tools/validar_muro_v2.py || falla=1
echo "== memorias y láminas de la versión 1"
python3 tools/validar_memorias_muro.py > /tmp/mem-muro.log 2>&1 && tail -1 /tmp/mem-muro.log || { tail -20 /tmp/mem-muro.log; falla=1; }
python3 tools/validar_planos_muro.py > /tmp/pl-muro.log 2>&1 && tail -1 /tmp/pl-muro.log || { tail -20 /tmp/pl-muro.log; falla=1; }
for app in zapata viga; do
  cd ../frava-$app
  echo "== frava-$app npm test";          npm test > /tmp/$app-test.log 2>&1 && grep -E "^# (pass|fail)" /tmp/$app-test.log || { tail -30 /tmp/$app-test.log; falla=1; }
done
exit $falla
