#!/usr/bin/env node
// Detalle del armado de columnas que agrega la tarea 184 (NSR-10 C.7.6.3, C.7.10.5.3, C.12.15–C.12.17).
const raiz = __dirname + '/../apps/frava-columna/src/';
const { verificarColumna } = require(raiz + 'calc/verificar');
const { calcularDiagrama } = require(raiz + 'calc/diagrama');
const { acerosCsv } = require(raiz + 'draw/acerosColumna');
const fs = require('fs'), path = require('path');
let fallas = 0;
const exige = (ok, t) => { if (!ok) { fallas++; console.log('FALLA ' + t); } };
const cerca = (a, b) => Number.isFinite(a) && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
const datos = (armado, x) => ({ b: 400, h: 400, fc: 25, fy: 420, Pu: 900, Mux: 0, Muy: 0, ...x,
  armado: { barrasX: 3, barrasY: 3, diametro: 20, recubrimiento: 40, estribo: 10, ...armado } });

const casos = [
  ['3×3 en 400×400', {}, {}],
  ['5×4 en 500×600', { barrasX: 5, barrasY: 4 }, { b: 500, h: 600 }],
  ['3×3 en 600×600, más de 150 mm libres', {}, { b: 600, h: 600 }],
  ['6×2 en 400×300, apretada', { barrasX: 6, barrasY: 2, diametro: 25 }, { h: 300 }],
];
for (const [n, a, x] of casos) {
  const d = datos(a, x), { barrasX: nx, barrasY: ny, diametro: db } = d.armado, d0 = 50 + db / 2;
  const sx = (d.b - 2 * d0) / (nx - 1) - db, sy = (d.h - 2 * d0) / (ny - 1) - db, min = Math.max(1.5 * db, 40);
  const grapas = (k, s) => (s > 150 ? k - 2 : Math.floor((k - 2) / 2));
  const v = verificarColumna(d);
  for (const [m, r] of [['verificar', v], ['diagrama', calcularDiagrama(d)]]) {
    const t = r.resultado?.detalle;
    if (!t) { exige(false, `${n} · ${m}: falta detalle`); continue; }
    exige(cerca(t.separacion.x, sx) && cerca(t.separacion.y, sy) && cerca(t.separacionMinima, min), `${n} · ${m}: separación`);
    exige(t.grapasX === grapas(nx, sx) && t.grapasY === grapas(ny, sy), `${n} · ${m}: grapas ${t.grapasX}, ${t.grapasY}`);
    const ok = Math.min(sx, sy) >= min;
    exige(r.resultado.cumpleSeparacion === ok && r.avisos.some((s) => /C\.7\.6\.3/.test(s)) === !ok, `${n} · ${m}: aviso de separación`);
  }
  if (Math.min(sx, sy) < min) exige(v.resultado?.cumple === false, `${n}: cumple con barras demasiado juntas`);
}

const R = 250 - 60, circ = verificarColumna({ seccion: 'circular', D: 500, fc: 25, fy: 420, Pu: 900,
  armado: { barras: 8, diametro: 20, recubrimiento: 40, estribo: 10 } }).resultado?.detalle;
exige(circ && cerca(circ.separacion.x, 2 * R * Math.sin(Math.PI / 8) - 20) && circ.grapasX === 0 && circ.grapasY === 0, 'circular: separación o grapas');

const empalme = (x, traccion, longitud, n) => {
  const e = verificarColumna(datos({}, x)).resultado?.detalle?.empalme;
  exige(e && e.traccion === traccion && cerca(e.longitud, longitud), `empalme ${n}: se espera ${longitud.toFixed(1)} mm y es ${e?.longitud}`);
};
empalme({}, false, 0.071 * 420 * 20, 'a compresión');
empalme({ fc: 20 }, false, 0.071 * 420 * 20 * 4 / 3, "a compresión con f'c = 20 MPa");
empalme({ fy: 500 }, false, (0.13 * 500 - 24) * 20, 'a compresión con fy = 500 MPa');
empalme({ Pu: 100, Mux: 150 }, true, 1.3 * 420 * 20 / (2.1 * 5), 'a tracción');
empalme({ Pu: 900, Mux: 10, Muy: 200 }, true, 1.3 * 420 * 20 / (2.1 * 5), 'a tracción solo en Y');
exige(verificarColumna(datos({ recubrimiento: 25 })).avisos.some((a) => /C\.7\.7\.1/.test(a)), 'recubrimiento de 25 mm sin aviso');

const csv = acerosCsv({ tipo: 'verificar', altura: 3, separacionEstribos: 200, datos: datos({ barrasX: 5, barrasY: 4 }, { b: 500, h: 600 }) });
exige(/grapa/i.test(csv) && /0\.52/.test(csv) && /0\.42/.test(csv), 'el CSV de aceros no lista las grapas de 0.52 y 0.42 m');

// Páginas del PDF que estaban mal citadas.
const malas = [/C\.7\.10\.4, p\. 118/, /C\.7\.10\.5, p\. 119/, /C\.10\.9\.3, p\. 160/, /C\.8\.5\.2, p\. 124/, /C\.10\.10\.1\.2, p\. 164/,
  /C\.7\.12\.2\.1, pp?\. (155 y )?116/, /C\.9-2 \(p\. 133\)/, /C\.9\.2\.1, (p\. |pp\. 299 y )133/, /pp\. 174 y 302/, /C\.4\.4\.1, PDF pp\. 72–75/];
const recorre = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? recorre(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const app of ['columna', 'muro', 'zapata', 'viga', 'mezclas']) for (const f of recorre(`${__dirname}/../apps/frava-${app}/src/draw`)) {
  const t = fs.readFileSync(f, 'utf8');
  for (const m of malas) exige(!m.test(t), `${path.basename(f)}: página mal citada ${t.match(m)?.[0]}`);
}
console.log(fallas + ' fallas');
process.exit(fallas ? 1 : 0);
