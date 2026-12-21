#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 121. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-pavimento
[ -d node_modules ] || npm ci > /tmp/pav-ci.log 2>&1 || { tail -20 /tmp/pav-ci.log; falla=1; }
echo "== frava-pavimento npm test";          npm test || falla=1
echo "== validar_pavimento.py (versión 1)";  python3 tools/validar_pavimento.py || falla=1
echo "== validar_pavimento_v2.py";           python3 tools/validar_pavimento_v2.py || falla=1
echo "== memorias y láminas de la versión 1"
python3 tools/validar_memorias_pavimento.py > /tmp/mem-pav.log 2>&1 && tail -1 /tmp/mem-pav.log || { tail -20 /tmp/mem-pav.log; falla=1; }
python3 tools/validar_planos_pavimento.py > /tmp/pl-pav.log 2>&1 && tail -1 /tmp/pl-pav.log || { tail -20 /tmp/pl-pav.log; falla=1; }
exit $falla
