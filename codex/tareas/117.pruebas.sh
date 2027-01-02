#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 117. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-columna
[ -d node_modules ] || npm ci > /tmp/columna-ci.log 2>&1 || { tail -20 /tmp/columna-ci.log; falla=1; }
echo "== frava-columna npm test";           npm test || falla=1
echo "== validar_columna.py (versión 1)";   python3 tools/validar_columna.py || falla=1
echo "== validar_columna_v2.py";            python3 tools/validar_columna_v2.py || falla=1
echo "== memorias y láminas de la versión 1"
python3 tools/validar_memorias_columna.py > /tmp/mem-columna.log 2>&1 && tail -1 /tmp/mem-columna.log || { tail -20 /tmp/mem-columna.log; falla=1; }
python3 tools/validar_planos_columna.py > /tmp/pl-columna.log 2>&1 && tail -1 /tmp/pl-columna.log || { tail -20 /tmp/pl-columna.log; falla=1; }
exit $falla
