#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 127. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
for app in zapata pavimento vial; do
  (cd apps/frava-$app && { [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; exit 1; }; }) || falla=1
done
cd apps/frava-zapata
echo "== frava-zapata npm test";                 npm test || falla=1
echo "== validar_zapata.py";                python3 tools/validar_zapata.py || falla=1
echo "== validar_memorias_zapata.py";      python3 tools/validar_memorias_zapata.py || falla=1
echo "== validar_zapata_v2.py";            python3 tools/validar_zapata_v2.py || falla=1
echo "== validar_memorias_zapata_v2.py";   python3 tools/validar_memorias_zapata_v2.py || falla=1
echo "== validar_planos_zapata.py";        python3 tools/validar_planos_zapata.py || falla=1
echo "== validar_planos_zapata_v2.py";     (python3 tools/validar_planos_zapata_v2.py > /tmp/pl-zap2.log 2>&1 && tail -1 /tmp/pl-zap2.log) || { tail -30 /tmp/pl-zap2.log; falla=1; }
echo "== frava-zapata expo export android"; npx expo export --platform android --output-dir /tmp/exp-zapata > /tmp/exp-zapata.log 2>&1 && tail -3 /tmp/exp-zapata.log || { tail -30 /tmp/exp-zapata.log; falla=1; }
cd ../frava-pavimento
echo "== validar_planos_pavimento.py";     (python3 tools/validar_planos_pavimento.py > /tmp/pav-dxf.log 2>&1 && tail -1 /tmp/pav-dxf.log) || { tail -20 /tmp/pav-dxf.log; falla=1; }
cd ../frava-vial
echo "== validar_planos_vial.py";          (python3 tools/validar_planos_vial.py > /tmp/vial-dxf.log 2>&1 && tail -1 /tmp/vial-dxf.log) || { tail -20 /tmp/vial-dxf.log; falla=1; }
for app in muro canal agua; do
  cd ../frava-$app
  [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; falla=1; }
  echo "== frava-$app npm test";            npm test > /tmp/$app-test.log 2>&1 && tail -8 /tmp/$app-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/$app-test.log; falla=1; }
done
cd ../..
echo "== web: construir";                   bash web/construir.sh > /tmp/web.log 2>&1 && tail -5 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: validar";                     (cd web && node validar_web.js) || falla=1
exit $falla
