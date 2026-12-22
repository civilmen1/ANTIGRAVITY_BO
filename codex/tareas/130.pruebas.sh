#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 130. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
for app in columna pavimento vial; do
  (cd apps/frava-$app && { [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; exit 1; }; }) || falla=1
done
cd apps/frava-columna
echo "== frava-columna npm test";                 npm test || falla=1
echo "== validar_columna.py";                python3 tools/validar_columna.py || falla=1
echo "== validar_memorias_columna.py";      python3 tools/validar_memorias_columna.py || falla=1
echo "== validar_columna_v2.py";            python3 tools/validar_columna_v2.py || falla=1
echo "== validar_memorias_columna_v2.py";   python3 tools/validar_memorias_columna_v2.py || falla=1
echo "== validar_planos_columna.py";        python3 tools/validar_planos_columna.py || falla=1
echo "== validar_planos_columna_v2.py";     (python3 tools/validar_planos_columna_v2.py > /tmp/col-dxf2.log 2>&1 && tail -1 /tmp/col-dxf2.log) || { tail -30 /tmp/col-dxf2.log; falla=1; }
echo "== nombres internos visibles en láminas y memorias"
if grep -lE "factorPnMax|cuantiaMax" tools/salida/planos_columna/*.dxf tools/salida/memorias_columna/*.html; then echo "FALLA: esos archivos muestran nombres internos"; falla=1; else echo "0 fallas"; fi
grep -q "C.10.3.6" tools/salida/planos_columna/circular-espiral-columna.dxf || { echo "FALLA: la lámina no cita C.10.3.6 en el factor de carga axial máxima"; falla=1; }
echo "== frava-columna expo export android"; npx expo export --platform android --output-dir /tmp/exp-columna > /tmp/exp-columna.log 2>&1 && tail -3 /tmp/exp-columna.log || { tail -30 /tmp/exp-columna.log; falla=1; }
cd ../frava-pavimento
echo "== validar_planos_pavimento.py";     (python3 tools/validar_planos_pavimento.py > /tmp/pav-dxf.log 2>&1 && tail -1 /tmp/pav-dxf.log) || { tail -20 /tmp/pav-dxf.log; falla=1; }
cd ../frava-vial
echo "== validar_planos_vial.py";          (python3 tools/validar_planos_vial.py > /tmp/vial-dxf.log 2>&1 && tail -1 /tmp/vial-dxf.log) || { tail -20 /tmp/vial-dxf.log; falla=1; }
for app in muro canal agua; do
  cd ../frava-$app
  [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; falla=1; }
  echo "== frava-$app npm test";            npm test > /tmp/$app-test.log 2>&1 && tail -8 /tmp/$app-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/$app-test.log; falla=1; }
done
cd ../..
echo "== web: construir";                   bash web/construir.sh > /tmp/web.log 2>&1 && tail -5 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: validar";                     (cd web && node validar_web.js) || falla=1
exit $falla
