# 155 · Flechas de corte y remates de Agua
Agente: codex
Archivos: apps/frava-agua/src/ui/, apps/frava-agua/src/draw/, apps/frava-agua/test/, apps/frava-muro/src/draw/planosMuro.js, apps/frava-muro/src/ui/pantallas/CalculoMuro.js, apps/frava-muro/test/, apps/frava-zapata/src/ui/pantallas/CalculoZapata.js, apps/frava-zapata/test/, apps/frava-losa/src/ui/, apps/frava-losa/test/
Depende de: 154 (sin integrar).
Pruebas: `codex/tareas/155.pruebas.sh`

## Problema

La 154 está casi lista, pero las flechas de A–A apuntan al lado contrario del que muestra el corte. Lee `codex/revisiones/154.md`. Es una vuelta corta: no recompongas las láminas.

Parte de tu trabajo anterior:

```bash
git fetch origin codex/154-ejemplos-que-abren && git checkout FETCH_HEAD -- apps/frava-agua/src apps/frava-agua/test apps/frava-muro/src apps/frava-muro/test apps/frava-zapata/src apps/frava-zapata/test apps/frava-losa/src apps/frava-losa/test
```

## Contrato

No cambia `src/calc/`, ni los validadores, ni `web/`. PDF y DXF llevan lo mismo.

## Qué hacer

1. En `componerAgua`, las flechas de A–A apuntan hacia arriba de la planta. Las de B–B no cambian. La flecha no toca la letra ni el dibujo.
2. Captación: en los dos cortes, «0.80 m» girado junto a su línea de cota, como en el tanque. Quita el «Muros 0.80 m» suelto.
3. Captación y cámara de inspección: la escala de la planta va debajo de la planta, centrada, sin tocar la regla gráfica.
4. Red: la escala va debajo del título «PLANTA DE RED», sin tocar rótulos de nudos.
5. Aducción: «estática = …» y su marca no tocan las progresivas.
6. Talud: quita los dos FS de debajo de la sección; ya están en el cuadro.
7. Memorias de Agua: la columna «Estado» de la trazabilidad no sale si ninguna fila la usa; las que tienen REFERENCIA o SELECCIONADO la conservan. «1 malla» en singular. Nunca un cero negativo.
8. Prueba en `apps/frava-agua/test/`: en captación, tanque y cámara rompe-presión, el lado en que el corte A–A dibuja la entrada corresponde al sentido de la flecha en la planta. Mirando hacia arriba, la izquierda del corte es la izquierda de la planta. La prueba debe fallar si se invierte la flecha.

## Fuera de alcance

Todo lo demás. Si ves otro defecto, anótalo en el resumen final.

## Pruebas de aceptación

`bash codex/tareas/155.pruebas.sh` debe terminar con código 0; pega su salida. No incluye `validar_apps`: su referencia todavía guarda las pantallas vacías y la actualiza Claude al integrar. Después mira en `web/capturas/documentos/` las láminas de captación, tanque, cámara rompe-presión, cámara de inspección, red, aducción y talud.
