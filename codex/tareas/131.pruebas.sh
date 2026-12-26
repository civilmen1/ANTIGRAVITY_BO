#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 131. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-losa
echo "== frava-losa npm test";              npm test || falla=1
echo "== validar_losa.py (versión 1)";      python3 tools/validar_losa.py || falla=1
echo "== validar_losa_v2.py";               python3 tools/validar_losa_v2.py || falla=1
echo "== validar_losa_vigueta.py";          python3 tools/validar_losa_vigueta.py || falla=1
echo "== memorias y láminas de la versión 1"
python3 tools/validar_memorias_losa.py > /tmp/mem-losa.log 2>&1 && tail -1 /tmp/mem-losa.log || { tail -20 /tmp/mem-losa.log; falla=1; }
python3 tools/validar_planos_losa.py > /tmp/pl-losa.log 2>&1 && tail -1 /tmp/pl-losa.log || { tail -20 /tmp/pl-losa.log; falla=1; }
for v in memorias planos; do python3 tools/validar_${v}_losa_v2.py > /tmp/v2-$v.log 2>&1 && tail -1 /tmp/v2-$v.log || { tail -20 /tmp/v2-$v.log; falla=1; }; done
exit $falla
