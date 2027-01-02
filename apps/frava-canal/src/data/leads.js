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
      headers: { 'Content-Type': 'application/json', 'X-Frava-App': identidad.app },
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

// Encola y trata de enviar todo lo pendiente. Sin señal, queda guardado para después.
export async function registrar(tipo, datos) {
  const registro = {
    tipo, ...identidad,
    fecha: new Date().toISOString(), ...datos,
  };
  const cola = await leer(COLA, []);
  cola.push(registro);
  guardar(COLA, cola);
  return vaciarCola();
}

export async function vaciarCola() {
  const cola = await leer(COLA, []);
  const quedan = [];
  for (const r of cola) {
    if (!(await enviar(r))) quedan.push(r);
  }
  guardar(COLA, quedan);
  return quedan.length === 0;
}
