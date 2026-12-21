#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 111. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-viga
echo "== frava-viga npm test";              npm test || falla=1
echo "== validar_viga.py (versión 1)";      python3 tools/validar_viga.py || falla=1
echo "== validar_viga_v2.py";               python3 tools/validar_viga_v2.py || falla=1
echo "== memorias y láminas de la versión 1"
python3 tools/validar_memorias_viga.py > /tmp/mem-viga.log 2>&1 && tail -1 /tmp/mem-viga.log || { tail -20 /tmp/mem-viga.log; falla=1; }
python3 tools/validar_planos_viga.py > /tmp/pl-viga.log 2>&1 && tail -1 /tmp/pl-viga.log || { tail -20 /tmp/pl-viga.log; falla=1; }
exit $falla
