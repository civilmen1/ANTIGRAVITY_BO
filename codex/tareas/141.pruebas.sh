#!/usr/bin/env bash
# Pruebas de aceptación de la tarea 141. El ciclo automático las corre desde la raíz del repositorio.
set -uo pipefail
falla=0
cd apps/frava-pavimento || exit 1
[ -d node_modules ] || npm ci > /tmp/pav-ci.log 2>&1 || { tail -20 /tmp/pav-ci.log; falla=1; }
echo "== frava-pavimento npm test";                 npm test || falla=1
for v in validar_piso validar_pca validar_pavimento validar_pavimento_v2 validar_memorias_pavimento validar_memorias_pavimento_v2 validar_planos_pavimento validar_planos_pavimento_v2; do
  echo "== $v.py"; (python3 tools/$v.py > /tmp/$v.log 2>&1 && tail -1 /tmp/$v.log) || { tail -65 /tmp/$v.log; falla=1; }
done
for f in tools/salida/memorias_pavimento/piso-almacen-cargas.csv; do [ -s $f ] || { echo "falta $f"; falla=1; }; done
echo "== frava-pavimento expo export android"; npx expo export --platform android --output-dir /tmp/exp-pavimento > /tmp/exp-pavimento.log 2>&1 && tail -3 /tmp/exp-pavimento.log || { tail -30 /tmp/exp-pavimento.log; falla=1; }
for app in muro canal agua; do
  cd ../frava-$app
  [ -d node_modules ] || npm ci > /tmp/$app-ci.log 2>&1 || { tail -20 /tmp/$app-ci.log; falla=1; }
  echo "== frava-$app npm test";            npm test > /tmp/$app-test.log 2>&1 && tail -8 /tmp/$app-test.log | grep -E "^# (pass|fail)" || { tail -30 /tmp/$app-test.log; falla=1; }
done
cd ../..
echo "== los íconos salen del programa"; antes=$(cat apps/*/assets/*icon.png | md5sum)
python3 apps/frava-canal/tools/iconos_apps.py || falla=1
[ "$antes" = "$(cat apps/*/assets/*icon.png | md5sum)" ] || { echo "FALLA iconos_apps.py no reproduce los PNG entregados"; falla=1; }
echo "== validar_iconos.py"; python3 apps/frava-canal/tools/validar_iconos.py || falla=1
echo "== rótulos de la memoria de pisos"
if grep -oE '>(estanteria|dinamica|otra|puntual|lineal|uniforme|interior|borde|esquina|junta|serrada|dilatacion)<' apps/frava-pavimento/tools/salida/memorias_pavimento/piso-*.html | sort | uniq -c | grep .; then echo "FALLA la memoria muestra valores internos"; falla=1; else echo "0 fallas"; fi
echo "== web: construir";                   bash web/construir.sh > /tmp/web.log 2>&1 && tail -5 /tmp/web.log || { tail -40 /tmp/web.log; falla=1; }
echo "== web: validar";                     (cd web && node validar_web.js) || falla=1
exit $falla
