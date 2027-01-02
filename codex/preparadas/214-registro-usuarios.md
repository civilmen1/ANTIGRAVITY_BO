# 214 · Registro de usuarios: enviar a la hoja privada de Google
Agente: codex
Archivos: apps/frava-canal/src/data/leads.js, apps/frava-canal/src/config.js, apps/frava-canal/src/ui/Registro.js, apps/frava-canal/test/, apps/frava-canal/backend-hf/ (borrar)
Pruebas: `codex/tareas/214.pruebas.sh`

Lee antes: `tools/registro/Codigo.gs` (es el servidor; no lo cambies), `apps/frava-canal/src/data/{leads,almacen,almacen.web}.js`, `src/config.js`, `src/ui/{Armazon,Registro}.js`, `App.js`.

## 1. Objetivo

El registro de las diez apps apunta a un servicio que nunca existió: todo queda en la cola del dispositivo. Ahora va a una hoja privada de Google del titular.

## 2. Envío

- `LEADS_URL = 'URL_PENDIENTE'` (Claude la pone antes de lanzar). `ENLACE_DESCARGA = 'https://apps.frava.tech/'`.
- `POST` con `Content-Type: text/plain;charset=utf-8` y sin encabezados propios. Google no responde la consulta previa (CORS) que provocan `application/json` o `X-Frava-App`, y en la web el envío fallaría. Sigue las redirecciones.
- Google responde siempre 200. El resultado está en el JSON: `{ok: true}` guardado; `{ok: false, descartar: true}` sale de la cola; cualquier otra cosa, un JSON roto o un fallo de red se reintenta.
- Cada registro lleva un `id` propio, creado al encolarlo. Los que ya esperan sin `id` lo reciben al vaciar la cola, antes de enviarlos, y se guarda.
- Orden: un registro va antes que sus descargas. Si uno falla de forma temporal, se detiene el vaciado y quedan él y los siguientes.
- Dos vaciados no corren a la vez, y lo que se encola durante uno no se pierde ni se duplica.
- La cola guarda 200 como máximo; si se llena, sale la descarga más antigua, nunca un registro.
- Un fallo del envío nunca impide ni demora la descarga del documento.

## 3. Pantalla

El permiso del formulario dice hoy que se guarda «el diseño que calculé». Solo Canal lo envía. El texto debe decir la verdad en cada app: las demás no mencionan el diseño. El resto no cambia.

## 4. Pruebas

`test/`, con `fetch` simulado: cuerpo y encabezados; los cuatro tipos de respuesta; orden; vaciado simultáneo; encolar durante un vaciado; cola antigua sin `id`; límite de 200. Una prueba pasa los registros que arma la app por `recibir` de `Codigo.gs` con el simulador de `tools/registro/validar_registro.js`.

## Fuera de alcance

`tools/registro/`, `web/`, datos nuevos del usuario, otras apps (heredan el cambio). Sin dependencias nuevas.
