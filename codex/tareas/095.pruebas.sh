#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 095. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-pavimento
[ -d node_modules ] || npm ci > /tmp/pav-ci.log 2>&1 || { tail -20 /tmp/pav-ci.log; falla=1; }
echo "== frava-pavimento npm test";              npm test || falla=1
echo "== validar_pavimento.py";             python3 tools/validar_pavimento.py || falla=1
echo "== validar_memorias_pavimento.py";   python3 tools/validar_memorias_pavimento.py || falla=1
echo "== validar_planos_pavimento.py";     python3 tools/validar_planos_pavimento.py || falla=1
echo "== frava-pavimento expo export android";   npx expo export --platform android --output-dir /tmp/exp-pav > /tmp/exp-pav.log 2>&1 && tail -3 /tmp/exp-pav.log || { tail -30 /tmp/exp-pav.log; falla=1; }
cd ../frava-vial
[ -d node_modules ] || npm ci > /tmp/vial-ci.log 2>&1 || { tail -20 /tmp/vial-ci.log; falla=1; }
echo "== frava-vial npm test";              npm test > /tmp/vial-test.log 2>&1 && tail -8 /tmp/vial-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/vial-test.log; falla=1; }
echo "== validar_planos_vial.py";          (python3 tools/validar_planos_vial.py > /tmp/vial-dxf.log 2>&1 && tail -2 /tmp/vial-dxf.log) || { tail -20 /tmp/vial-dxf.log; falla=1; }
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
