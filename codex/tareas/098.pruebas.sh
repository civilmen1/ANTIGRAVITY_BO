#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 098. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
for app in muro pavimento vial; do
  (cd apps/frava-$app && { [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; exit 1; }; }) || falla=1
done
cd apps/frava-muro
echo "== frava-muro npm test";               npm test || falla=1
echo "== validar_muro.py";                   python3 tools/validar_muro.py || falla=1
echo "== validar_memorias_muro.py";          python3 tools/validar_memorias_muro.py || falla=1
echo "== validar_planos_muro.py";            python3 tools/validar_planos_muro.py || falla=1
echo "== frava-muro expo export android";    npx expo export --platform android --output-dir /tmp/exp-muro > /tmp/exp-muro.log 2>&1 && tail -3 /tmp/exp-muro.log || { tail -30 /tmp/exp-muro.log; falla=1; }
cd ../frava-pavimento
echo "== validar_planos_pavimento.py";       (python3 tools/validar_planos_pavimento.py > /tmp/pav-dxf.log 2>&1 && tail -1 /tmp/pav-dxf.log) || { tail -20 /tmp/pav-dxf.log; falla=1; }
cd ../frava-vial
echo "== validar_planos_vial.py";            (python3 tools/validar_planos_vial.py > /tmp/vial-dxf.log 2>&1 && tail -1 /tmp/vial-dxf.log) || { tail -20 /tmp/vial-dxf.log; falla=1; }
cd ../frava-canal
echo "== frava-canal npm test";              npm test > /tmp/canal-test.log 2>&1 && tail -8 /tmp/canal-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/canal-test.log; falla=1; }
echo "== frava-canal validar_dxf.py";        (python3 tools/validar_dxf.py > /tmp/canal-dxf.log 2>&1 && tail -2 /tmp/canal-dxf.log) || { tail -20 /tmp/canal-dxf.log; falla=1; }
cd ../frava-agua
echo "== frava-agua npm test";               npm test > /tmp/agua-test.log 2>&1 && tail -8 /tmp/agua-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/agua-test.log; falla=1; }
echo "== frava-agua validar_dxf_agua.py";    (python3 tools/validar_dxf_agua.py > /tmp/agua-dxf.log 2>&1 && tail -2 /tmp/agua-dxf.log) || { tail -20 /tmp/agua-dxf.log; falla=1; }
for app in zapata columna viga losa; do
  cd ../frava-$app
  if [ -f tools/validar_planos_$app.py ] && [ -f tools/planos_$app.js ]; then
    [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1
    echo "== validar_planos_$app.py";        (python3 tools/validar_planos_$app.py > /tmp/$app-dxf.log 2>&1 && tail -1 /tmp/$app-dxf.log) || { tail -20 /tmp/$app-dxf.log; falla=1; }
  fi
done
exit $falla
