#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 089. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
cd apps/frava-vial
falla=0
echo "== frava-vial npm test";            npm test || falla=1
echo "== tools/validar_hidraulica.py";    python3 tools/validar_hidraulica.py || falla=1
exit $falla
