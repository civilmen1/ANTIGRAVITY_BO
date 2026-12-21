#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 123. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
for app in muro zapata viga pavimento vial; do
  (cd apps/frava-$app && { [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; exit 1; }; }) || falla=1
done
cd apps/frava-muro
echo "== frava-muro npm test";              npm test || falla=1
echo "== validar_muro.py";                  python3 tools/validar_muro.py || falla=1
echo "== validar_memorias_muro.py";         python3 tools/validar_memorias_muro.py || falla=1
echo "== validar_muro_v2.py";               python3 tools/validar_muro_v2.py || falla=1
echo "== validar_memorias_muro_v2.py";      python3 tools/validar_memorias_muro_v2.py || falla=1
echo "== validar_planos_muro_v2.py";            (python3 tools/validar_planos_muro_v2.py > /tmp/muro-dxf2.log 2>&1 && tail -1 /tmp/muro-dxf2.log) || { tail -25 /tmp/muro-dxf2.log; falla=1; }
echo "== validar_planos_muro.py";           (python3 tools/validar_planos_muro.py > /tmp/muro-dxf.log 2>&1 && tail -1 /tmp/muro-dxf.log) || { tail -20 /tmp/muro-dxf.log; falla=1; }
echo "== frava-muro expo export android";   npx expo export --platform android --output-dir /tmp/exp-muro > /tmp/exp-muro.log 2>&1 && tail -3 /tmp/exp-muro.log || { tail -30 /tmp/exp-muro.log; falla=1; }
cd ../frava-pavimento
echo "== validar_planos_pavimento.py";      (python3 tools/validar_planos_pavimento.py > /tmp/pav-dxf.log 2>&1 && tail -1 /tmp/pav-dxf.log) || { tail -20 /tmp/pav-dxf.log; falla=1; }
cd ../frava-vial
echo "== validar_planos_vial.py";           (python3 tools/validar_planos_vial.py > /tmp/vial-dxf.log 2>&1 && tail -1 /tmp/vial-dxf.log) || { tail -20 /tmp/vial-dxf.log; falla=1; }
for app in zapata columna canal agua; do
  cd ../frava-$app
  [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; falla=1; }
  echo "== frava-$app npm test";            npm test > /tmp/$app-test.log 2>&1 && grep -E "^# (pass|fail)" /tmp/$app-test.log || { tail -30 /tmp/$app-test.log; falla=1; }
done
cd ../..
echo "== web: construir";                   bash web/construir.sh > /tmp/web.log 2>&1 && tail -5 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: validar";                     (cd web && node validar_web.js) || falla=1
exit $falla
