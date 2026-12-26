"""Receptor de registros de las apps FRAVA -> dataset privado de Hugging Face.

Los registros se escriben en un JSONL local y CommitScheduler los sube al dataset cada
5 minutos (un commit por lote, no uno por registro). Sin HF_TOKEN el Space responde 503
para que la app conserve el registro en su cola y lo reintente.
"""
import json
import os
import re
import time
import uuid
from collections import defaultdict, deque
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse

DATASET = os.environ.get("DATASET_REPO", "civilmen/frava-leads")
TOKEN = os.environ.get("HF_TOKEN")
APPS = {"frava-canal", "frava-agua", "frava-vial", "frava-pavimento", "frava-muro", "frava-losa",
        "frava-viga", "frava-columna", "frava-mezclas", "frava-zapata"}
# Origen de la versión web (apps.frava.tech y apps.frava.com.bo); las apps nativas no envían Origin.
ORIGENES_WEB = [o for o in os.environ.get("ORIGENES_WEB", "https://apps.frava.tech,https://apps.frava.com.bo").split(",") if o]
CONTACTO = os.environ.get("CONTACTO_PRIVACIDAD", "el mismo número o correo desde el que FRAVA te contacte")

carpeta = Path("datos")
carpeta.mkdir(exist_ok=True)
archivo = carpeta / f"registros-{uuid.uuid4().hex[:8]}.jsonl"

scheduler = None
if TOKEN:
    from huggingface_hub import CommitScheduler
    scheduler = CommitScheduler(repo_id=DATASET, repo_type="dataset", folder_path=carpeta,
                                path_in_repo="registros", every=5, token=TOKEN, private=True)

app = FastAPI(title="FRAVA leads", docs_url=None, redoc_url=None)
app.add_middleware(CORSMiddleware, allow_origins=ORIGENES_WEB, allow_methods=["POST"],
                   allow_headers=["Content-Type", "X-Frava-App"], max_age=86400)
_ventanas: dict[str, deque] = defaultdict(deque)
LIMITE, VENTANA = 30, 3600  # 30 registros por IP por hora


def _limitado(ip: str) -> bool:
    ahora = time.time()
    q = _ventanas[ip]
    while q and ahora - q[0] > VENTANA:
        q.popleft()
    if len(q) >= LIMITE:
        return True
    q.append(ahora)
    return False


def _texto(v, n=120):
    return str(v)[:n].strip() if v is not None else ""


def limpiar(d: dict) -> dict:
    tel = re.sub(r"\D", "", _texto(d.get("telefono"), 20)).removeprefix("591")
    diseno = d.get("diseno") if isinstance(d.get("diseno"), dict) else {}
    return {
        "tipo": _texto(d.get("tipo"), 20),
        "app": _texto(d.get("app"), 30),
        "version": _texto(d.get("version"), 15),
        "fecha_app": _texto(d.get("fecha"), 40),
        "nombre": _texto(d.get("nombre"), 80),
        "telefono": tel if re.fullmatch(r"[67]\d{7}", tel) else "",
        "email": _texto(d.get("email"), 120),
        "rol": _texto(d.get("rol"), 30),
        "municipio": _texto(d.get("municipio"), 80),
        "departamento": _texto(d.get("departamento"), 30),
        "region": _texto(d.get("region"), 20),
        "proyecto": _texto(d.get("proyecto"), 120),
        "accion": _texto(d.get("accion"), 20),
        "consentimiento": d.get("consentimiento") if isinstance(d.get("consentimiento"), dict) else None,
        "diseno": {k: diseno[k] for k in list(diseno)[:12] if isinstance(diseno[k], (int, float, str, bool))},
    }


@app.get("/")
def estado():
    return {"ok": True, "guardando": bool(scheduler)}


@app.post("/lead")
async def lead(req: Request):
    if req.headers.get("x-frava-app") not in APPS:
        return JSONResponse({"ok": False}, status_code=403)
    ip = req.headers.get("x-forwarded-for", req.client.host if req.client else "?").split(",")[0]
    if _limitado(ip):
        return JSONResponse({"ok": False, "error": "demasiados registros"}, status_code=429)
    cuerpo = await req.body()
    if len(cuerpo) > 8192:
        return JSONResponse({"ok": False}, status_code=413)
    try:
        datos = json.loads(cuerpo)
        assert isinstance(datos, dict)
    except Exception:
        return JSONResponse({"ok": False}, status_code=400)
    if not scheduler:
        return JSONResponse({"ok": False, "error": "sin almacenamiento"}, status_code=503)
    fila = limpiar(datos)
    if fila["tipo"] == "registro" and not (fila["consentimiento"] or {}).get("acepta"):
        return JSONResponse({"ok": False, "error": "sin consentimiento"}, status_code=400)
    fila["recibido"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    with scheduler.lock:
        with archivo.open("a", encoding="utf-8") as f:
            f.write(json.dumps(fila, ensure_ascii=False) + "\n")
    return {"ok": True}


@app.get("/privacidad", response_class=HTMLResponse)
def privacidad():
    return f"""<!doctype html><html lang="es"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>FRAVA · Política de privacidad</title>
<body style="font-family:system-ui;max-width:680px;margin:32px auto;padding:0 16px;line-height:1.5;color:#14130F;background:#F4F1E8">
<h1>Política de privacidad de las apps FRAVA</h1>
<p><b>Qué guardamos.</b> Cuando descargás una memoria o un plano te pedimos nombre, celular, correo (opcional),
ocupación, municipio, departamento y nombre del proyecto. También guardamos los datos principales del diseño que
calculaste (caudal, dimensiones del canal) y la fecha.</p>
<p><b>Para qué.</b> Para poner tu nombre en los documentos y para contactarte por WhatsApp o correo sobre las apps
y servicios de ingeniería de FRAVA. No vendemos ni cedemos tus datos a terceros.</p>
<p><b>Dónde.</b> En un repositorio privado de Hugging Face al que solo accede el equipo de FRAVA.</p>
<p><b>Cuánto tiempo.</b> Hasta que pidas que los borremos.</p>
<p><b>Tus derechos.</b> Podés pedir ver, corregir o borrar tus datos escribiendo a {CONTACTO}.</p>
<p><b>Permisos de la app.</b> Solo usa internet para enviar el registro. Los cálculos se hacen en tu celular.</p>
</body></html>"""
