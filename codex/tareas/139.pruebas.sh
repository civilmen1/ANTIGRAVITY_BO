#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 139. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-zapata || exit 1
[ -d node_modules ] || npm ci > /tmp/zap-ci.log 2>&1 || { tail -20 /tmp/zap-ci.log; falla=1; }
echo "== frava-zapata npm test";                 npm test || falla=1
for v in validar_pilote validar_planos_pilote validar_zapata validar_zapata_v2 validar_memorias_zapata validar_memorias_zapata_v2 validar_planos_zapata validar_planos_zapata_v2; do
  echo "== $v.py"; (python3 tools/$v.py > /tmp/$v.log 2>&1 && tail -1 /tmp/$v.log) || { tail -65 /tmp/$v.log; falla=1; }
done
for f in tools/salida/memorias_zapata/pilote-excavado-estratos.csv; do [ -s $f ] || { echo "falta $f"; falla=1; }; done
echo "== frava-zapata expo export android"; npx expo export --platform android --output-dir /tmp/exp-zapata > /tmp/exp-zapata.log 2>&1 && tail -3 /tmp/exp-zapata.log || { tail -30 /tmp/exp-zapata.log; falla=1; }
for app in muro canal agua; do
  cd ../frava-$app
  [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; falla=1; }
  echo "== frava-$app npm test";            npm test > /tmp/$app-test.log 2>&1 && tail -8 /tmp/$app-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/$app-test.log; falla=1; }
done
cd ../..
echo "== web: construir";                   bash web/construir.sh > /tmp/web.log 2>&1 && tail -5 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: validar";                     (cd web && node validar_web.js) || falla=1
exit $falla
