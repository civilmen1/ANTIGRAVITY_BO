#!/usr/bin/env bash
# Construye el sitio estático de apps.frava.com.bo en web/sitio. Se ejecuta desde la raíz del repositorio.
set -euo pipefail
raiz="$(cd "$(dirname "$0")/.." && pwd)"
sitio="$raiz/web/sitio"
rm -rf "$sitio"
mkdir -p "$sitio"
# Se exporta cada app que ya tiene interfaz (app.json); las que solo tienen motor se saltan.
for app in agua canal vial pavimento muro zapata mezclas columna viga losa; do
  [ -f "$raiz/apps/frava-$app/app.json" ] || continue
  echo "== exportando FRAVA ${app^}"
  (cd "$raiz/apps/frava-$app" && npx expo export --platform web --output-dir "$sitio/$app")
  test -f "$sitio/$app/index.html"
done
cp -r "$raiz/web/inicio/." "$sitio/"
echo "apps.frava.com.bo" > "$sitio/CNAME"
: > "$sitio/.nojekyll"
echo "Sitio listo en $sitio"
