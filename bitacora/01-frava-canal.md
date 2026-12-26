# Bitácora 01 · FRAVA Canal (planilla 10 → app Android)

**Fecha:** 04-12-2026
**Origen:** planilla 10 del Top 10 (`reports/Top diez planillas Excel ingeniería civil.md`): canal de riego.
**Código:** `apps/frava-canal/`

## Qué se hizo

1. **Motor de cálculo** (`src/calc/canal.js`): canal trapezoidal en flujo uniforme (Manning), tirante normal y
   crítico por bisección, Froude, energía específica, ancho de máxima eficiencia, bordo libre USBR o práctico (y/3),
   verificaciones de velocidad y Froude, cómputo de concreto y excavación. 8 pruebas (`npm test`).
2. **Salidas** (`src/draw/`):
   - Memoria de cálculo A4 en PDF (datos, método, resultados, verificaciones, cómputos, limitaciones).
   - Plano tipo A3 horizontal en PDF: sección típica a escala normalizada (elige 1:10…1:500 según el tamaño),
     cotas, nivel de agua, banqueta y camino de servicio, cuadro de datos hidráulicos, detalle de junta, notas,
     escala gráfica y cajetín con nombre del usuario.
   - DXF R12 solo con espacio modelo, en metros, con capas `C-CANL-REVS`, `C-CANL-AGUA`, `C-TOPO-EXST`,
     `C-ANNO-TEXT` (validado con ezdxf: 0 errores).
3. **App** (Expo SDK 57): elige departamento → eslogan regional; datos, resultado en vivo con la sección
   dibujada, y tres descargas. La primera descarga pide registro con consentimiento.
4. **Registro de clientes potenciales:** la app envía a un Space de Hugging Face (`backend-hf/`), que escribe en el
   dataset privado `civilmen/frava-leads`. Sin conexión, los registros quedan en cola en el celular.
5. **APK:** workflow `.github/workflows/frava-canal-apk.yml` (prueba, prebuild y `assembleRelease`; deja el APK
   como artefacto descargable).

## Pendiente (requiere acción del titular)

- [ ] Crear el Space `civilmen/frava-leads` (Docker) desde la web de Hugging Face y subir `backend-hf/`.
      La API de HF rechazó crearlo sin plan PRO. Agregar el secreto `HF_TOKEN` (token con escritura).
- [ ] Clave de firma propia y AAB para Play Store (el APK del workflow está firmado con clave de depuración:
      sirve para instalar directo, no para Play).
- [ ] Cuenta de Google Play Console, ficha (texto en `LANZAMIENTO.md`), política de privacidad
      (`/privacidad` del Space) y formulario de seguridad de datos (se recolectan nombre, teléfono, correo).
- [ ] Revisión del cálculo y de las notas del plano por ingeniero responsable; contrastar f'c, juntas y
      bordo libre con los términos de referencia que se usen en Bolivia.

## Lecciones

- La fórmula USBR de bordo libre es para el bordo del terraplén; en canales revestidos pequeños sale
  conservadora. Por eso la app deja elegir el criterio práctico y/3.
- El texto de las cotas cortas no entra sobre la línea: se pone al costado o debajo.
