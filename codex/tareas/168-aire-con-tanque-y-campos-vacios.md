# 168 · Cámaras de aire con destino tanque y campos que no se vacían
Agente: codex
Archivos: apps/frava-agua/App.js, apps/frava-agua/src/calc/camarasPurga.js, apps/frava-agua/src/ui/, apps/frava-agua/src/draw/, apps/frava-agua/test/, apps/frava-agua/tools/casos_agua.js
Depende de: 167 (no integrada: se parte de su rama).
Pruebas: `codex/tareas/168.pruebas.sh`

## Antes de empezar

`git fetch origin codex/167-cierre-camaras-purga && git checkout FETCH_HEAD -- apps/frava-agua`. Láminas, DXF, memoria y vaciado de la 167 están bien: no los rehagas.

## 1. Campos que muestran un valor que el cálculo no usa

En el navegador, con el ejemplo de Cámaras de purga abierto, pulsa «Vaciar datos» o modifica la aducción. Los campos D, recubrimiento, presión estática, L1, dz1, L2 y dz2 siguen mostrando 0.1524, 1.12, 35, 500… mientras el cálculo usa los datos de la aducción. Causa: `VACIOS.camarasPurga` no tiene esas claves; el campo pasa a `undefined` y React Native Web conserva el texto anterior. En Captación pasa lo mismo con el caudal de diseño y los dos aforos.

Corrígelo una sola vez para todas las obras: al vaciar, toda clave de texto que `DATOS` tenga y `VACIOS` no, queda en `''`. Revisa que `zona` de Población siga funcionando. Los cálculos deben dar lo mismo con `''` que antes con la clave ausente.

Prueba: para cada obra, el estado vacío tiene definidas todas las claves de `DATOS`, y el resultado con el estado vacío no cambia.

## 2. Cámaras de aire cuando la aducción termina en un tanque

`valvulasDePerfil` omite la ventosa en los puntos altos cuando hay un tanque más abajo y el punto queda 10 m o más bajo el nivel dinámico. El Reglamento lo permite (5.2.2 (3), p. 167). Pero la misma válvula debe admitir aire al descargar la tubería (5.2.2 (1), p. 167). Hoy Cámaras de purga avisa «Falta entrada de aire al vaciar» y no ofrece la cámara; con el destino por defecto, nadie ve una cámara de aire.

- `estaciones()` agrega como cámara de aire cada punto alto interior que la aducción omitió. Usa la misma definición de punto alto que `valvulasDePerfil`, mesetas incluidas (una sola cámara, en el inicio de la meseta). No cambies `aduccion.js` ni sus resultados.
- La numeración VA-01, VA-02… sigue la progresiva, con ventosas de la aducción y agregadas juntas.
- Cada cámara agregada lleva `agregada: true` y el aviso «La aducción puede omitir esta ventosa (5.2.2 (3), p. 167). Se propone para admitir aire al vaciar las purgas vecinas (5.2.2 (1), p. 167).». La tabla «Cámaras de la aducción» de la memoria las distingue con una columna «Origen»: «Aducción» o «Entrada de aire al vaciar».
- Como los puntos altos ya tienen cámara, los ramales de las purgas terminan en ellos igual que antes y su aviso de falta de aire desaparece. El tiempo de vaciado no cambia.
- Los puntos altos sin ninguna purga vecina no se agregan.

Pruebas, con el perfil (0; 200) (300; 170) (600; 140) (900; 160) (1500; 120) (2100; 150) (2600; 110) (3000; 125) (3600; 95), Q = 6 L/s y presión de trabajo 150 m.c.a.:
- Destino tanque: VP-01, VA-01, VP-02, VA-02, VP-03, VA-03 en 600, 900, 1500, 2100, 2600 y 3000 m; las tres VA agregadas; tiempos de VP-01 a VP-03 de 4,95, 7,01 y 6,07 min.
- Destino red: las mismas seis cámaras, ninguna agregada, sin el aviso.
- Una meseta alta y un perfil sin purgas.
- La memoria, el perfil y las exportaciones de Aducción no cambian en ninguno de los dos casos.

## Fuera de alcance

Los demás archivos de `src/calc/`, `tools/validar_*.py`, las demás apps, dependencias y `web/`.

## Pruebas de aceptación

`npm test` termina con 0 fallas en las diez apps y `bash codex/tareas/168.pruebas.sh` termina con código 0. Pega su salida.
