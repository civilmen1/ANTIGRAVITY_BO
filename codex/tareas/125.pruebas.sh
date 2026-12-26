#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 125. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-viga
[ -d node_modules ] || npm ci > /tmp/viga-ci.log 2>&1 || { tail -20 /tmp/viga-ci.log; falla=1; }
echo "== frava-viga npm test";                 npm test || falla=1
echo "== validar_viga.py";                python3 tools/validar_viga.py || falla=1
echo "== validar_memorias_viga.py";      python3 tools/validar_memorias_viga.py || falla=1
echo "== validar_viga_v2.py";             python3 tools/validar_viga_v2.py > /tmp/v2.log 2>&1 && tail -1 /tmp/v2.log || { tail -20 /tmp/v2.log; falla=1; }
echo "== validar_memorias_viga_v2.py";    python3 tools/validar_memorias_viga_v2.py || falla=1
echo "== validar_planos_viga.py";         python3 tools/validar_planos_viga.py > /tmp/pl-viga.log 2>&1 && tail -1 /tmp/pl-viga.log || { tail -20 /tmp/pl-viga.log; falla=1; }
echo "== validar_planos_viga_v2.py";      (python3 tools/validar_planos_viga_v2.py > /tmp/pl-viga2.log 2>&1 && tail -1 /tmp/pl-viga2.log) || { tail -30 /tmp/pl-viga2.log; falla=1; }
echo "== frava-viga expo export android"; npx expo export --platform android --output-dir /tmp/exp-viga > /tmp/exp-viga.log 2>&1 && tail -3 /tmp/exp-viga.log || { tail -30 /tmp/exp-viga.log; falla=1; }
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
