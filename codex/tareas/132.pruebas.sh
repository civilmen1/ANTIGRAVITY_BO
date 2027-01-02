#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 132. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-losa
[ -d node_modules ] || npm ci > /tmp/losa-ci.log 2>&1 || { tail -20 /tmp/losa-ci.log; falla=1; }
echo "== frava-losa npm test";                 npm test || falla=1
echo "== validar_losa.py";                python3 tools/validar_losa.py || falla=1
echo "== validar_memorias_losa.py";      python3 tools/validar_memorias_losa.py || falla=1
echo "== validar_losa_v2.py";            python3 tools/validar_losa_v2.py > /tmp/lv2.log 2>&1 && tail -1 /tmp/lv2.log || { tail -20 /tmp/lv2.log; falla=1; }
echo "== validar_memorias_losa_v2.py";   python3 tools/validar_memorias_losa_v2.py || falla=1
echo "== validar_planos_losa.py";        python3 tools/validar_planos_losa.py > /tmp/pl-losa.log 2>&1 && tail -1 /tmp/pl-losa.log || { tail -20 /tmp/pl-losa.log; falla=1; }
echo "== validar_planos_losa_v2.py";     (python3 tools/validar_planos_losa_v2.py > /tmp/pl-losa2.log 2>&1 && tail -1 /tmp/pl-losa2.log) || { tail -30 /tmp/pl-losa2.log; falla=1; }
echo "== validar_losa_vigueta.py";     (python3 tools/validar_losa_vigueta.py > /tmp/lvig.log 2>&1 && tail -1 /tmp/lvig.log) || { tail -20 /tmp/lvig.log; falla=1; }
echo "== validar_vigueta_docs.py";     (python3 tools/validar_vigueta_docs.py > /tmp/lvd.log 2>&1 && tail -1 /tmp/lvd.log) || { tail -40 /tmp/lvd.log; falla=1; }
echo "== frava-losa expo export android"; npx expo export --platform android --output-dir /tmp/exp-losa > /tmp/exp-losa.log 2>&1 && tail -3 /tmp/exp-losa.log || { tail -30 /tmp/exp-losa.log; falla=1; }
for app in muro pavimento vial; do
  cd ../frava-$app
  [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; falla=1; }
  echo "== frava-$app npm test";            npm test > /tmp/$app-test.log 2>&1 && tail -8 /tmp/$app-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/$app-test.log; falla=1; }
done
for app in canal agua; do
  cd ../frava-$app
  echo "== frava-$app npm test";            npm test > /tmp/$app-test.log 2>&1 && tail -8 /tmp/$app-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/$app-test.log; falla=1; }
done
cd ../..
echo "== web: construir";                   bash web/construir.sh > /tmp/web.log 2>&1 && tail -5 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: validar";                     (cd web && node validar_web.js) || falla=1
exit $falla
