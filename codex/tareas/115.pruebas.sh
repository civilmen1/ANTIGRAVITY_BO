#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 115. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-zapata
[ -d node_modules ] || npm ci > /tmp/zapata-ci.log 2>&1 || { tail -20 /tmp/zapata-ci.log; falla=1; }
echo "== frava-zapata npm test";            npm test || falla=1
echo "== validar_zapata.py (versión 1)";    python3 tools/validar_zapata.py || falla=1
echo "== validar_zapata_v2.py";             python3 tools/validar_zapata_v2.py || falla=1
echo "== memorias y láminas de la versión 1"
python3 tools/validar_memorias_zapata.py > /tmp/mem-zapata.log 2>&1 && tail -1 /tmp/mem-zapata.log || { tail -20 /tmp/mem-zapata.log; falla=1; }
python3 tools/validar_planos_zapata.py > /tmp/pl-zapata.log 2>&1 && tail -1 /tmp/pl-zapata.log || { tail -20 /tmp/pl-zapata.log; falla=1; }
exit $falla
