#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 168. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
APPS="canal agua vial pavimento muro zapata columna viga losa mezclas"
for a in $APPS; do
  [ -d apps/frava-$a/node_modules ] || (cd apps/frava-$a && npm ci) > /tmp/$a-ci.log 2>&1 || { tail -20 /tmp/$a-ci.log; falla=1; }
done
echo "== cálculo sin cambios"
h=$(find apps/*/src/calc -type f ! -name camarasPurga.js | LC_ALL=C sort | xargs sha256sum | sha256sum | cut -d' ' -f1)
[ "$h" = "0a3880fd40c35b1c1fed4c69924d5fb0d7a2248855f2cc52c05904f4b69b3bbe" ] && echo "0 fallas" || { echo "FALLA cambió src/calc"; falla=1; }
for a in $APPS; do
  echo "== frava-$a npm test"; (cd apps/frava-$a && npm test) > /tmp/$a-test.log 2>&1 && grep -E "^(# |ℹ )(pass|fail)" /tmp/$a-test.log || { echo "FALLA npm test de $a"; grep "^not ok" /tmp/$a-test.log; grep -m3 -A14 "^not ok" /tmp/$a-test.log; falla=1; }
  for v in apps/frava-$a/tools/validar_*.py; do
    n=$(basename $v .py); [ $n = validar_iconos ] && continue
    (cd apps/frava-$a && python3 tools/$n.py) > /tmp/$n.log 2>&1 && echo "$n: $(tail -1 /tmp/$n.log)" || { echo "FALLA $n"; tail -30 /tmp/$n.log; falla=1; }
  done
done
for a in agua; do
  echo "== frava-$a expo export android"; (cd apps/frava-$a && npx expo export --platform android --output-dir /tmp/exp-$a) > /tmp/exp-$a.log 2>&1 && tail -1 /tmp/exp-$a.log || { tail -30 /tmp/exp-$a.log; falla=1; }
done
echo "== web: construir";          bash web/construir.sh > /tmp/web.log 2>&1 && tail -1 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: desarrollo"; node web/desarrollo.js || falla=1
echo "== web: validar";            (cd web && node validar_web.js) || falla=1
echo "== web: validar_documentos"; (cd web && node validar_documentos.js) || falla=1
echo "== web: validar_apps"; (cd web && node validar_apps.js --oscuro) || falla=1
exit $falla
