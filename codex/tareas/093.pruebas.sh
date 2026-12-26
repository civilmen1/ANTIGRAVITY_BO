#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 093. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-pavimento
echo "== frava-pavimento npm test";         npm test || falla=1
echo "== validar_pavimento.py";             python3 tools/validar_pavimento.py || falla=1
for app in vial canal agua; do
  cd ../frava-$app
  echo "== frava-$app npm test";            npm test > /tmp/$app-test.log 2>&1 && tail -8 /tmp/$app-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/$app-test.log; falla=1; }
done
exit $falla
