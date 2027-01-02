---
title: FRAVA Leads
emoji: 📐
colorFrom: gray
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
---

API mínima que recibe los registros de las apps FRAVA y los guarda en el dataset
privado `civilmen/frava-leads`. El token de escritura va como secreto `HF_TOKEN` del Space.

- `POST /lead`: registro o descarga (JSON).
- `GET /privacidad`: política de privacidad (enlazada desde la app y la ficha de Play).
- `GET /`: estado.

Versión web: el Space acepta peticiones del navegador (CORS) solo desde los orígenes de
`ORIGENES_WEB` (por defecto `https://apps.frava.tech,https://apps.frava.com.bo`; varios separados por coma).
Apps aceptadas en `X-Frava-App`: `frava-canal`, `frava-agua` y `frava-vial`.
