#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 224. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
APPS="canal agua vial pavimento muro zapata columna viga losa mezclas"
for a in $APPS; do
  [ -d apps/frava-$a/node_modules ] || (cd apps/frava-$a && npm ci) > /tmp/$a-ci.log 2>&1 || { tail -20 /tmp/$a-ci.log; falla=1; }
done
echo "== cálculo de las demás obras sin cambios"
h=$({ find apps/*/src/calc -type f ! -path "apps/frava-columna/src/calc/nudo.js" ! -path "apps/frava-columna/src/calc/sismo.js" ! -path "apps/frava-viga/src/calc/vigaSismica.js" | LC_ALL=C sort | xargs sha256sum; grep -v "^module.exports" apps/frava-viga/src/calc/vigaSismica.js; grep -v "No se revisan la columna fuerte\|nudo" apps/frava-columna/src/calc/sismo.js; } | sha256sum | cut -d" " -f1)
[ "$h" = "e74812297b7f3d008ca8a49dc8d5085c90b18ebfd79bf268aa035352d5d540e3" ] && echo "0 fallas" || { echo "FALLA cambió src/calc"; falla=1; }
for a in $APPS; do
  echo "== frava-$a npm test"; (cd apps/frava-$a && npm test) > /tmp/$a-test.log 2>&1 && grep -E "^(# |ℹ )(pass|fail)" /tmp/$a-test.log || { echo "FALLA npm test de $a"; grep "^not ok" /tmp/$a-test.log; grep -m3 -A14 "^not ok" /tmp/$a-test.log; falla=1; }
  for v in apps/frava-$a/tools/validar_*.py; do
    n=$(basename $v .py); [ $n = validar_iconos ] && continue
    (cd apps/frava-$a && python3 tools/$n.py) > /tmp/$n.log 2>&1 && echo "$n: $(tail -1 /tmp/$n.log)" || { echo "FALLA $n"; tail -30 /tmp/$n.log; falla=1; }
  done
done
echo "== unión con momento"; [ -f apps/frava-zapata/src/calc/unionMomento.js ] && ! grep -rq "La app no calcula ese refuerzo" apps/frava-zapata/src && echo "0 fallas" || { echo "FALLA falta la unión a tracción"; falla=1; }
echo "== mapas"; node tools/validar_mapas.js || falla=1
echo "== requisitos de purga"; node tools/validar_requisitos_purga.js || falla=1
echo "== requisitos de columna"; node tools/validar_requisitos_columna.js || falla=1
echo "== cortante de columna"; node tools/validar_cortante_columna.js || falla=1
echo "== sismo en columna"; node tools/validar_sismo_columna.js || falla=1
echo "== detalle de viga"; node tools/validar_detalle_viga.js || falla=1
echo "== sismo en viga"; node tools/validar_sismo_viga.js || falla=1
echo "== losa sin vigas"; node tools/validar_losa_sin_vigas.js || falla=1
echo "== estribos en losa"; node tools/validar_estribos_losa.js || falla=1
echo "== esquinas de losa"; node tools/validar_esquinas_losa.js || falla=1
echo "== modelo k-θ"; node tools/validar_ktheta.js || falla=1
echo "== cuantías y cm"; node tools/validar_cuantias_losa.js || falla=1
echo "== cuantías de viga"; node tools/validar_cuantias_viga.js || falla=1
echo "== cuantías de zapata"; node tools/validar_cuantias_zapata.js || falla=1
echo "== cuantías de muro"; node tools/validar_cuantias_muro.js || falla=1
echo "== cuantías de columna"; node tools/validar_cuantias_columna.js || falla=1
echo "== cuantías de vías"; node tools/validar_cuantias_vias.js || falla=1
echo "== torsión en viga"; node tools/validar_torsion_viga.js || falla=1
echo "== nudo viga–columna"; node tools/validar_nudo_columna.js || falla=1
echo "== vista de purga"; [ -d web/node_modules ] || (cd web && npm ci) > /tmp/web-ci.log 2>&1; node tools/validar_purga_vista.js || falla=1
echo "== color de los DXF"; python3 tools/validar_color_dxf.py || falla=1
for a in columna viga; do
  echo "== frava-$a expo export android"; (cd apps/frava-$a && npx expo export --platform android --output-dir /tmp/exp-$a) > /tmp/exp-$a.log 2>&1 && tail -1 /tmp/exp-$a.log || { tail -30 /tmp/exp-$a.log; falla=1; }
done
echo "== web: construir";          bash web/construir.sh > /tmp/web.log 2>&1 && tail -1 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: desarrollo"; node web/desarrollo.js || falla=1
echo "== web: decimales"; node web/decimales.js || falla=1
echo "== web: validar";            (cd web && node validar_web.js) || falla=1
echo "== web: validar_documentos"; (cd web && node validar_documentos.js) || falla=1
exit $falla
