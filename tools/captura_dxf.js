// Preload de validar_color_dxf.py: guarda los DXF que producen las pruebas de cada app.
// Uso: CAPTURA_DXF=carpeta NODE_OPTIONS="--require .../captura_dxf.js" npm test
const Module = require('node:module');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const carpeta = process.env.CAPTURA_DXF;
const POR_FUNCION = 10;
const cuenta = {};

function guardar(nombre, dxf) {
  const id = createHash('sha256').update(dxf).digest('hex').slice(0, 10);
  const ruta = path.join(carpeta, `${nombre}-${id}.dxf`);
  if ((cuenta[nombre] ??= 0) >= POR_FUNCION || fs.existsSync(ruta)) return;
  cuenta[nombre]++;
  fs.writeFileSync(ruta, dxf);
}

if (carpeta) {
  const original = Module._extensions['.js'];
  Module._extensions['.js'] = function cargar(modulo, archivo) {
    original(modulo, archivo);
    const m = archivo.match(/apps\/frava-(\w+)\/src\/draw\/(\w+)\.js$/);
    if (!m || m[2] === 'dxfLamina' || !modulo.exports || typeof modulo.exports !== 'object') return;
    for (const [nombre, f] of Object.entries(modulo.exports)) {
      if (typeof f !== 'function' || !/dxf/i.test(nombre)) continue;
      const envuelta = function envuelta(...a) {
        const r = f.apply(this, a);
        if (typeof r === 'string' && /^\s*0\r?\nSECTION/.test(r) && r.includes('CAJETIN_FRAVA')) guardar(`${m[1]}-${nombre}`, r);
        return r;
      };
      modulo.exports[nombre] = Object.assign(envuelta, f);
    }
  };
}
