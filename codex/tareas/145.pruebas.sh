#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 145. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
APPS="canal agua vial pavimento muro zapata columna viga losa mezclas"
for a in $APPS; do
  cd apps/frava-$a || exit 1
  [ -d node_modules ] || npm ci > /tmp/$a-ci.log 2>&1 || { tail -20 /tmp/$a-ci.log; falla=1; }
  cd ../..
done
echo "== cálculo, dibujo y datos sin cambios"
h=$(find apps/*/src/calc apps/*/src/draw apps/*/src/data -type f | LC_ALL=C sort | xargs sha256sum | sha256sum | cut -d' ' -f1)
[ "$h" = "7b17ead4ccea3e2a88f4b854a57b336703908c7c5a1964eefc285002a5bc2507" ] && echo "0 fallas" || { echo "FALLA cambió src/calc, src/draw o src/data"; falla=1; }
for a in $APPS; do
  echo "== frava-$a npm test"; (cd apps/frava-$a && npm test) > /tmp/$a-test.log 2>&1 && grep -E "^(# |ℹ )(pass|fail)" /tmp/$a-test.log || { tail -40 /tmp/$a-test.log; falla=1; }
done
for a in canal agua losa; do
  echo "== frava-$a expo export android"; (cd apps/frava-$a && npx expo export --platform android --output-dir /tmp/exp-$a) > /tmp/exp-$a.log 2>&1 && tail -1 /tmp/exp-$a.log || { tail -30 /tmp/exp-$a.log; falla=1; }
done
echo "== web: construir"; bash web/construir.sh > /tmp/web.log 2>&1 && tail -2 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: validar";      (cd web && node validar_web.js)  || falla=1
echo "== web: validar_apps"; (cd web && node validar_apps.js --oscuro) || falla=1
exit $falla
