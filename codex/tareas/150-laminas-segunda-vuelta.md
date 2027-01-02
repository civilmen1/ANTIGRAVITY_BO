# 150 · Láminas de Vial, Pavimento y Agua: segunda vuelta de la 149
Agente: codex
Archivos: los mismos de la 149, más apps/frava-{agua,vial,pavimento,zapata}/test/
Depende de: 149 (entregada, sin integrar).
Pruebas: `codex/tareas/150.pruebas.sh`

## Problema

La 149 mejora las láminas, pero rompe seis pruebas y deja defectos visibles en el cajón y en las hojas de Agua que la web no abre. Lee `codex/revisiones/149.md`.

Empieza con la entrega anterior: `git checkout origin/codex/149-laminas-vial-pavimento-agua -- apps`

## Contrato

El de la tarea 149, completo. Los validadores y `web/` no se modifican. `src/calc/` y las memorias no cambian.

## Qué hacer

### A. Pruebas: actualiza solo lo que describe el formato viejo

- `frava-agua/test/laminaAduccion.test.js`: la exageración vertical ahora lleva punto decimal y debe coincidir en lámina y vista 3D. Conserva las demás comprobaciones.
- `frava-vial/test/planosVial.test.js`: el perfil tiene ahora una isométrica. Mantén que quede dentro de su ventana y diga «Sin escala», y admite el armado en su capa de acero.
- `frava-pavimento/test/planoJuntas.test.js`: con un carril hay tres vistas. Mantén que no aparezca nada de amarre.
- `frava-zapata/test/planosZapata.test.js`: sin gancho calculado no debe salir «Las barras llevan gancho»; el aviso «sin ganchos» sí sale siempre.
- Ninguna otra prueba se debilita ni se elimina.

### B. Cajón (Vial)

1. La sección se dibuja a 1:50 y mide 40 mm. Llévala a la mayor escala normalizada que quepa y **recorta el relleno** con línea de rotura: Hf se acota sin dibujarse completo.
2. P1, P2 y P3 flotan en el hueco de la celda. Cada uno con directriz a su barra, y distinguiendo cara interior y exterior.
3. La isométrica toca el cuadro de datos y sus barras parecen sueltas: algunas sobresalen del hormigón. Revisa cada barra contra su recubrimiento y dibuja las dos caras de losas y muros como marcos legibles.
4. «Armadura por cara» tiene una fila vacía. Las separaciones van en mm, como en las demás láminas («c/150 mm»), sin cambiar el valor.
5. «Control: entrada» se escribe «Control de entrada».
6. En el perfil, la escala del cajetín y el rótulo de cada vista dicen lo mismo; las vistas a escala llevan su «Escala 1:N».

### C. Cuneta (Vial)

El tirante de 0.067 m no se distingue. Agrega un detalle ampliado de la zona mojada, con y, T, z1 y z2 acotados. Agua en azul en la sección y en la planta, con el eje del fondo.

### D. Agua

1. **Red de distribución**: sigue con la composición vieja y con coma decimal. Pásala a la nueva: punto decimal, alturas ISO 3098, plano de red más grande, y tabla de tramos con diámetro, longitud, caudal y velocidad si el resultado los tiene. Un plano de red no necesita isométrica.
2. **Perfiles de colector y aducción**: el texto de la guitarra queda cruzado por las líneas de sus filas. Da a cada fila la altura que pide un texto de 2.5 mm y céntralo.
3. **Notas**: la nota 5 de aducción invade el cajetín. Parte las líneas según el ancho real hasta el cuadro de revisiones, en `lineasNotas`, para todas las apps.
4. Cámara: «H = 3.128 m» señala un tubo; acótala en el pozo. «Fondo = salida» toca el título de la isométrica.
5. Cotas cruzadas: «0.60 m» en el sumidero, «4.80 m» en la cámara rompe-presión, «Ø 9.57 m» en el tanque, «Salida» y «Limpieza» sobre su directriz.
6. Captación: la planta marca un solo extremo de los cortes A-A y B-B.
7. Subtítulos «VENTANA», «LADERA» y «COMBINADO»: en oración, con sentido propio («Sumidero de ventana»).

### E. Pavimento

En el rígido, planta de losas con juntas y su detalle **solo si** el proyecto ya definió la modulación. Si no, una nota: «Modulación de juntas: ver lámina de juntas».

## Fuera de alcance

Láminas de Canal, memorias, cálculos, `web/`, `.github/`, `tools/validar_*.py` y dependencias nuevas.

## Pruebas de aceptación

`bash codex/tareas/150.pruebas.sh` debe terminar con código 0; pega su salida. Después **abre** los PDF y los PNG de `apps/frava-agua/tools/salida/` y comprueba uno por uno los puntos B a E.
