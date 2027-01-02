#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 108. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-losa
echo "== frava-losa npm test";              npm test || falla=1
echo "== validar_losa.py";                  python3 tools/validar_losa.py || falla=1
for app in viga columna zapata muro pavimento vial canal agua; do
  cd ../frava-$app
  echo "== frava-$app npm test";            npm test > /tmp/$app-test.log 2>&1 && tail -8 /tmp/$app-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/$app-test.log; falla=1; }
done
exit $falla
