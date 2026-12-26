# 141 · Ícono propio en cada app
Agente: codex
Archivos: apps/*/assets/icon.png, apps/*/assets/adaptive-icon.png, apps/frava-canal/tools/iconos_apps.py, apps/frava-pavimento/src/ y test/
Depende de: 140 (integrada).
Pruebas: `codex/tareas/141.pruebas.sh`

## Problema

Las diez apps se instalan con el mismo ícono, el de FRAVA Canal. En el teléfono solo se distinguen por el nombre.

## Contrato

`apps/frava-canal/tools/validar_iconos.py`, de Claude, **no se modifica**. Su encabezado define medidas, fuente y zona segura.

## Qué hacer

1. `apps/frava-canal/tools/iconos_apps.py` (Pillow, ya instalado con matplotlib) genera los íconos de las diez apps a partir de `web/inicio/<app>.png`:
   - `icon.png`: 1024 × 1024 RGB, escalado con buena calidad.
   - `adaptive-icon.png`: 1024 × 1024 RGBA, con el dibujo completo reducido y centrado dentro de la zona segura de Android. No debe verse un recuadro
     contra el fondo `#14130F` de `app.json`.
   - El resultado es el mismo cada vez que se ejecuta. No dibujes ni alteres los íconos: son de Antigravity.
2. Ejecútalo y deja los veinte PNG en el repositorio. `splash.png` y `app.json` no cambian.
3. En la memoria de pisos de FRAVA Pavimento, la tabla de cargas muestra los valores internos `estanteria`, `dinamica`, `puntual`… Muestra los rótulos de la pantalla
   («Estantería definida», «Dinámica», «Otra»; «Puntual», «Lineal», «Uniforme»; «Interior», «Borde», «Esquina», «Junta») y «Serrada» en la junta, y así con sus demás
   opciones. Reutiliza las listas de `Piso.js`: si hace falta, muévelas a un módulo común, sin duplicarlas. Los archivos CSV y JSON conservan los valores internos.

## Fuera de alcance

- `web/`, `.github/`, los validadores y cualquier cálculo.

## Pruebas de aceptación

`bash codex/tareas/141.pruebas.sh` debe terminar con código 0.
