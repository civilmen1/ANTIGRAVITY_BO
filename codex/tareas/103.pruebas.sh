#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 103. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-columna
[ -d node_modules ] || npm ci > /tmp/columna-ci.log 2>&1 || { tail -20 /tmp/columna-ci.log; falla=1; }
echo "== frava-columna npm test";                 npm test || falla=1
echo "== validar_columna.py";                python3 tools/validar_columna.py || falla=1
echo "== validar_memorias_columna.py";      python3 tools/validar_memorias_columna.py || falla=1
echo "== frava-columna expo export android"; npx expo export --platform android --output-dir /tmp/exp-columna > /tmp/exp-columna.log 2>&1 && tail -3 /tmp/exp-columna.log || { tail -30 /tmp/exp-columna.log; falla=1; }
for app in muro pavimento vial; do
  cd ../frava-$app
  [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; falla=1; }
  echo "== frava-$app npm test";            npm test > /tmp/$app-test.log 2>&1 && tail -8 /tmp/$app-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/$app-test.log; falla=1; }
done
for app in canal agua; do
  cd ../frava-$app
  echo "== frava-$app npm test";            npm test > /tmp/$app-test.log 2>&1 && tail -8 /tmp/$app-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/$app-test.log; falla=1; }
done
cd ../..
echo "== web: construir";                   bash web/construir.sh > /tmp/web.log 2>&1 && tail -5 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: validar";                     (cd web && node validar_web.js) || falla=1
exit $falla
