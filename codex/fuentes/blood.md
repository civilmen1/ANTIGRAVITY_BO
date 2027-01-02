# Blood en FRAVA

Blood es un lenguaje compilado de Anomaly (los autores de OpenCode), con licencia MIT. Consultado el 2027-01-02 en
<https://github.com/anomalyco/blood> (`README.md`, `docs/targets.md`, `skills/blood/`), versión 0.0.30.

| Tema | Qué dice la fuente o qué se midió |
|---|---|
| Madurez | «early pre-alpha», sin compatibilidad hacia atrás antes de la 1.0 |
| Web | Compila a `wasm32-unknown-unknown`, probado en su CI |
| Android | `android-arm64`, compilación cruzada con NDK, API 28 o mayor. No figura como probado en su CI |
| iOS | Solo desde una Mac con Xcode |
| Prueba propia | `aceroRectangular` de Losa en WebAssembly: 208 bytes, idéntico al JavaScript en 3645 casos |
| Panel de Losa (tarea 215) | 32 000 casos al azar idénticos, 18 kB, 1.71 µs por panel frente a 3.53 µs |
| APK y Expo Go | Hermes no trae WebAssembly. En la APK se necesita un módulo nativo; en Expo Go no se puede |

## Cómo se adopta

1. Entra primero el cálculo, sin pantallas ni láminas. El JavaScript sigue siendo el que usan las apps.
2. Un cálculo pasa a producción cuando da lo mismo que el actual en todos los casos y corre en web, en la APK y en Expo Go.
3. Expo Go no carga código nativo propio. Hace falta resolverlo antes de quitar el JavaScript.
4. La versión se fija en `tools/instalar_blood.sh`. Se sube con una tarea propia.
5. Las fuentes de ingeniería no cambian por cambiar de lenguaje.
