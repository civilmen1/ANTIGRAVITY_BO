#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 047. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
cd apps/frava-canal
falla=0
echo "== npm test";                 npm test || falla=1
echo "== tools/validar_dxf.py";     python3 tools/validar_dxf.py || falla=1
echo "== expo export android";     npx expo export --platform android --output-dir /tmp/exp-check > /tmp/exp.log 2>&1 && tail -3 /tmp/exp.log || { tail -30 /tmp/exp.log; falla=1; }
exit $falla
