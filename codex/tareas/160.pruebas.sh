#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 160. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
APPS="canal agua vial pavimento muro zapata columna viga losa mezclas"
for a in $APPS; do
  [ -d apps/frava-$a/node_modules ] || (cd apps/frava-$a && npm ci) > /tmp/$a-ci.log 2>&1 || { tail -20 /tmp/$a-ci.log; falla=1; }
done
echo "== cálculo sin cambios"
h=$(find apps/*/src/calc -type f | grep -v cajonEstructura.js | LC_ALL=C sort | xargs sha256sum | sha256sum | cut -d' ' -f1)
[ "$h" = "65c9fe5f456e57505474c485e5159017a7af9de96bf5f97e999ad93505e1ead9" ] && echo "0 fallas" || { echo "FALLA cambió src/calc"; falla=1; }
for a in $APPS; do
  echo "== frava-$a npm test"; (cd apps/frava-$a && npm test) > /tmp/$a-test.log 2>&1 && grep -E "^(# |ℹ )(pass|fail)" /tmp/$a-test.log || { tail -40 /tmp/$a-test.log; falla=1; }
  for v in apps/frava-$a/tools/validar_*.py; do
    n=$(basename $v .py); [ $n = validar_iconos ] && continue
    (cd apps/frava-$a && python3 tools/$n.py) > /tmp/$n.log 2>&1 && echo "$n: $(tail -1 /tmp/$n.log)" || { echo "FALLA $n"; tail -30 /tmp/$n.log; falla=1; }
  done
done
for a in canal columna pavimento vial; do
  echo "== frava-$a expo export android"; (cd apps/frava-$a && npx expo export --platform android --output-dir /tmp/exp-$a) > /tmp/exp-$a.log 2>&1 && tail -1 /tmp/exp-$a.log || { tail -30 /tmp/exp-$a.log; falla=1; }
done
echo "== web: construir";          bash web/construir.sh > /tmp/web.log 2>&1 && tail -1 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: desarrollo"; node web/desarrollo.js || falla=1
echo "== web: validar";            (cd web && node validar_web.js) || falla=1
echo "== web: validar_documentos"; (cd web && node validar_documentos.js) || falla=1
echo "== web: validar_apps"; (cd web && node validar_apps.js --oscuro) || falla=1
exit $falla
