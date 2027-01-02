#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 088. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
cd apps/frava-canal
falla=0
echo "== npm test";                 npm test || falla=1
echo "== tools/validar_dxf.py";     python3 tools/validar_dxf.py || falla=1
echo "== expo export android";     npx expo export --platform android --output-dir /tmp/exp-check > /tmp/exp.log 2>&1 && tail -3 /tmp/exp.log || { tail -30 /tmp/exp.log; falla=1; }
cd ../frava-agua
echo "== frava-agua npm test";      npm test || falla=1
echo "== frava-agua validar_dxf_agua"; python3 tools/validar_dxf_agua.py || falla=1
echo "== frava-agua plantillas";    node tools/plantillas_agua.js && python3 tools/validar_plantillas.py || falla=1
echo "== frava-agua exportaciones"; node tools/exportaciones_agua.js && python3 tools/validar_exportaciones.py && python3 tools/validar_plant3d.py || falla=1
echo "== frava-agua memorias";        node tools/memorias_agua.js && python3 tools/validar_memorias.py || falla=1
echo "== frava-agua expo export";   npx expo export --platform android --output-dir /tmp/exp-agua > /tmp/exp-agua.log 2>&1 && tail -3 /tmp/exp-agua.log || { tail -30 /tmp/exp-agua.log; falla=1; }
cd ../..
echo "== web: construir";          bash web/construir.sh > /tmp/web.log 2>&1 && tail -5 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: validar";            (cd web && node validar_web.js) || falla=1
exit $falla
