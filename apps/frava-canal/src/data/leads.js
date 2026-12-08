import { LEADS_URL, APP_ID, APP_VERSION } from '../config';
import { leer, guardar } from './almacen';

let identidad = { app: APP_ID, version: APP_VERSION };

export function configurarLeads({ app = APP_ID, version = APP_VERSION }) {
  identidad = { app, version };
}

const COLA = 'leads_pendientes.json';

async function enviar(registro) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(LEADS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Frava-App': registro.app ?? identidad.app },
      body: JSON.stringify(registro),
      signal: ctrl.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

let pendiente = Promise.resolve();

function enOrden(operacion) {
  const siguiente = pendiente.then(operacion);
  pendiente = siguiente.catch(() => {});
  return siguiente;
}

async function enviarPendientes(cola) {
  const quedan = [];
  for (const registro of cola) {
    if (!(await enviar(registro))) quedan.push(registro);
  }
  guardar(COLA, quedan);
  return quedan.length === 0;
}

// Encola antes de enviar y conserva lo pendiente cuando no hay conexión.
export function registrar(tipo, datos) {
  const registro = {
    tipo, ...identidad,
    fecha: new Date().toISOString(), ...datos,
  };
  return enOrden(async () => {
    const cola = await leer(COLA, []);
    cola.push(registro);
    guardar(COLA, cola);
    return enviarPendientes(cola);
  });
}

export function vaciarCola() {
  return enOrden(async () => enviarPendientes(await leer(COLA, [])));
}
