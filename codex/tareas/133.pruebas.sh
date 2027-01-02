#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 133. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-mezclas || exit 1
[ -d node_modules ] || npm ci > /tmp/mez-ci.log 2>&1 || { tail -20 /tmp/mez-ci.log; falla=1; }
echo "== frava-mezclas npm test";              npm test || falla=1
echo "== validar_mezclas.py";                  (python3 tools/validar_mezclas.py > /tmp/mez.log 2>&1 && tail -1 /tmp/mez.log) || { head -40 /tmp/mez.log; tail -1 /tmp/mez.log; falla=1; }
for f in mezcla-catalogo.html mezcla-catalogo.csv; do [ -s tools/salida/memorias_mezclas/$f ] || { echo "falta $f"; falla=1; }; done
echo "== expo export android";                 npx expo export --platform android --output-dir /tmp/exp-mez > /tmp/exp-mez.log 2>&1 && tail -3 /tmp/exp-mez.log || { tail -30 /tmp/exp-mez.log; falla=1; }
for app in canal agua muro viga; do
  cd ../frava-$app
  [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; falla=1; }
  echo "== frava-$app npm test";               npm test > /tmp/$app-test.log 2>&1 && tail -8 /tmp/$app-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/$app-test.log; falla=1; }
done
cd ../..
echo "== web: construir";                      bash web/construir.sh > /tmp/web.log 2>&1 && tail -5 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: validar";                        (cd web && node validar_web.js) || falla=1
exit $falla
