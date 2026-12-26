#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 128. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
for app in pavimento vial; do
  (cd apps/frava-$app && { [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; exit 1; }; }) || falla=1
done
cd apps/frava-pavimento
echo "== frava-pavimento npm test";             npm test || falla=1
echo "== validar_pavimento.py";                 python3 tools/validar_pavimento.py || falla=1
echo "== validar_memorias_pavimento.py";        python3 tools/validar_memorias_pavimento.py || falla=1
echo "== validar_pavimento_v2.py";              python3 tools/validar_pavimento_v2.py || falla=1
echo "== validar_memorias_pavimento_v2.py";     python3 tools/validar_memorias_pavimento_v2.py || falla=1
echo "== validar_planos_pavimento.py";          (python3 tools/validar_planos_pavimento.py > /tmp/pav-dxf.log 2>&1 && tail -1 /tmp/pav-dxf.log) || { tail -20 /tmp/pav-dxf.log; falla=1; }
echo "== validar_planos_pavimento_v2.py";       (python3 tools/validar_planos_pavimento_v2.py > /tmp/pav-dxf2.log 2>&1 && tail -1 /tmp/pav-dxf2.log) || { tail -30 /tmp/pav-dxf2.log; falla=1; }
echo "== frava-pavimento expo export android";  npx expo export --platform android --output-dir /tmp/exp-pav > /tmp/exp-pav.log 2>&1 && tail -3 /tmp/exp-pav.log || { tail -30 /tmp/exp-pav.log; falla=1; }
cd ../frava-vial
echo "== validar_planos_vial.py";               (python3 tools/validar_planos_vial.py > /tmp/vial-dxf.log 2>&1 && tail -1 /tmp/vial-dxf.log) || { tail -20 /tmp/vial-dxf.log; falla=1; }
for app in muro canal agua; do
  cd ../frava-$app
  [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; falla=1; }
  echo "== frava-$app npm test";                npm test > /tmp/$app-test.log 2>&1 && grep -E "^# (pass|fail)" /tmp/$app-test.log || { tail -30 /tmp/$app-test.log; falla=1; }
done
cd ../..
echo "== web: construir";                       bash web/construir.sh > /tmp/web.log 2>&1 && tail -5 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: validar";                         (cd web && node validar_web.js) || falla=1
exit $falla
