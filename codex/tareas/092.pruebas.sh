#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 092. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-vial
[ -d node_modules ] || npm ci > /tmp/vial-ci.log 2>&1 || { tail -20 /tmp/vial-ci.log; falla=1; }
echo "== frava-vial npm test";              npm test || falla=1
echo "== validar_hidraulica.py";            python3 tools/validar_hidraulica.py || falla=1
echo "== validar_memorias_vial.py";         python3 tools/validar_memorias_vial.py || falla=1
echo "== validar_estructura.py";           python3 tools/validar_estructura.py || falla=1
echo "== validar_planos_vial.py";          python3 tools/validar_planos_vial.py || falla=1
echo "== frava-vial expo export android";   npx expo export --platform android --output-dir /tmp/exp-vial > /tmp/exp-vial.log 2>&1 && tail -3 /tmp/exp-vial.log || { tail -30 /tmp/exp-vial.log; falla=1; }
cd ../frava-canal
echo "== frava-canal npm test";             npm test > /tmp/canal-test.log 2>&1 && tail -8 /tmp/canal-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/canal-test.log; falla=1; }
echo "== frava-canal validar_dxf.py";      (python3 tools/validar_dxf.py > /tmp/canal-dxf.log 2>&1 && tail -2 /tmp/canal-dxf.log) || { tail -20 /tmp/canal-dxf.log; falla=1; }
cd ../frava-agua
echo "== frava-agua npm test";              npm test > /tmp/agua-test.log 2>&1 && tail -8 /tmp/agua-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/agua-test.log; falla=1; }
echo "== frava-agua validar_dxf_agua.py";  (python3 tools/validar_dxf_agua.py > /tmp/agua-dxf.log 2>&1 && tail -2 /tmp/agua-dxf.log) || { tail -20 /tmp/agua-dxf.log; falla=1; }
cd ../..
echo "== web: construir";                   bash web/construir.sh > /tmp/web.log 2>&1 && tail -5 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: validar";                     (cd web && node validar_web.js) || falla=1
exit $falla
