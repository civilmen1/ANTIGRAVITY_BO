const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { documentoPavimento } = require('./documentoPavimento');
const { camposPca } = require('../ui/datos');
const { P0, KIP } = require('../calc/pca');

const colores = { fatiga: '#005c88', erosion: '#af4014' };
const nombres = { fatiga: 'Fatiga', erosion: 'Erosión', simple: 'Simple', tandem: 'Tándem', tridem: 'Trídem' };
const decimal = (n, d = 1) => (Math.abs(n) >= 1e10 || (n > 0 && n < 0.5 * 10 ** -d)
  ? n.toExponential(2) : num(n, d)).replace('.', ',');
const porcentaje = n => decimal(n, 2);
const admisible = n => n == null ? 'ilimitado' : decimal(n, 0);

function filasPca(r) {
  return [
    ['Reacción de diseño k', decimal(r.kDiseno), 'MN/m³'],
    ['Camiones de diseño', decimal(r.camiones, 0)],
    ['Espesor de losa', r.h == null ? 'Sin solución' : decimal(r.h), 'mm'],
    ...(r.h == null ? [] : [
      ['Daño por fatiga', decimal(r.fatiga), '%'], ['Daño por erosión', decimal(r.erosion), '%'],
      ['Rige', nombres[r.rige]],
    ]),
  ];
}

function tablaEjes(r) {
  return [['Tipo', 'kN', 'n', 'SR', 'N fatiga', 'N erosión', 'Fatiga %', 'Erosión %'],
    ...r.filas.map(f => [nombres[f.tipo], f.carga, decimal(f.repeticiones, 0), decimal(f.relacion, 4),
      admisible(f.Nfatiga), admisible(f.Nerosion), porcentaje(f.fatiga), porcentaje(f.erosion)])];
}

const svg = (alto, contenido) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 ${alto}" width="100%" font-size="13" font-family="sans-serif" fill="#142836">${contenido}</svg>`;
function seccionPca(e, r) {
  const h = r.h * 0.24, s = (e.subbase?.espesor ?? 0) * 0.24;
  return svg(h + s + 45, `<rect x="10" y="6" width="320" height="${h}" fill="#c8dce6"/>
    <text x="20" y="${11 + h / 2}">Losa de hormigón · ${r.h} mm</text>
    ${s ? `<rect x="10" y="${6 + h}" width="320" height="${s}" fill="#ebd6a9"/>
      <text x="20" y="${11 + h + s / 2}">Subbase ${e.subbase.tipo === 'cemento' ? 'tratada con cemento' : 'granular'} · ${e.subbase.espesor} mm</text>` : ''}
    <path d="M10 ${6 + h + s}h320" stroke="#142836" stroke-width="2"/>
    <text x="20" y="${26 + h + s}">Apoyo · k = ${decimal(r.kDiseno)} MN/m³</text>`);
}

function curvaPca(r) {
  const x = h => 44 + (h - 100) * 1.1;
  const y = d => 167 - Math.min(200, d) * 0.62;
  return svg(220, `<text x="44" y="18" fill="${colores.fatiga}">━ Fatiga</text>
    <text x="150" y="18" fill="${colores.erosion}">━ Erosión</text>
    ${[0, 100, 200].map(d => `<text x="40" y="${y(d) + 4}" text-anchor="end">${d === 200 ? '≥' : ''}${d}%</text>
      <path d="M44 ${y(d)}H326" stroke="${d === 100 ? '#364957' : '#a9bbc5'}" stroke-dasharray="4 3"/>`).join('')}
    ${[110, 170, 230, 290, 350].map(h => `<text x="${x(h)}" y="186" text-anchor="middle">${h}</text>`).join('')}
    <text x="180" y="209" text-anchor="middle">Espesor (mm)</text>
    ${r.h == null ? '' : `<path d="M${x(r.h)} 32V167" stroke="#405565"/>`}
    ${Object.entries(colores).map(([k, color]) => `<polyline fill="none" stroke="${color}" stroke-width="2.5"
      points="${r.curva.map(p => x(p.h) + ',' + y(p[k])).join(' ')}"/>
      ${r.h == null ? '' : `<circle cx="${x(r.h)}" cy="${y(r[k])}" r="4" fill="${color}"/>`}`).join('')}`);
}

function entradaPca(e) {
  const filas = [];
  const agregar = (k, valor, defecto) => {
    const [nombre, unidad] = camposPca[k];
    filas.push([nombre, valor ?? defecto, unidad, valor == null ? 'Por defecto · PCA 1984' : 'Ingresado']);
  };
  agregar('modo', e.modo === 'dimensionar' ? 'Buscar espesor' : 'Verificar');
  if (e.modo !== 'dimensionar') agregar('h', e.h);
  agregar('MR', e.MR);
  agregar('LSF', e.LSF, 1.1);
  agregar('juntas', e.juntas, 'pasadores');
  agregar('berma', e.berma == null ? undefined : e.berma ? 'Sí' : 'No', 'No');
  agregar('k', e.k);
  if (e.subbase) {
    agregar('tipo', e.subbase.tipo);
    agregar('espesor', e.subbase.espesor);
  }
  if (e.transito.camiones != null) agregar('camiones', e.transito.camiones);
  else for (const [k, defecto] of Object.entries({ tpdc: undefined, crecimiento: 0, anios: 20, direccion: 0.5, carril: 1 })) {
    agregar(k, e.transito[k], defecto);
  }
  return tablaVial(e.ejes.map(f => [nombres[f.tipo], f.carga, f.por1000]), ['Tipo', 'Carga (kN)', 'Ejes por 1000 camiones'])
    + '<h3>Datos generales</h3>' + tablaVial(filas, ['Dato', 'Valor', 'Unidad', 'Origen']);
}

function detallePca(e, r) {
  if (!r.filas) return '';
  const [titulos, ...filas] = tablaEjes(r);
  const f = r.filas.reduce((a, b) => a[r.rige] >= b[r.rige] ? a : b);
  const eje = e.ejes[r.filas.indexOf(f)];
  return `<h3>Sección a escala vertical</h3>${seccionPca(e, r)}
    <h3>Interpolación bilineal en espesor y k · PCA 1984, tablas 6a a 8b</h3>
    ${tablaVial(Object.keys(P0).map(t => [nombres[t], P0[t], decimal(r.esfuerzo[t], 5), decimal(r.factorErosion[t], 5)]),
      ['Tipo', 'P₀ (kip)', 'σeq (MPa)', 'FE'])}
    <h3>Daño por eje</h3>${tablaVial(filas, titulos)}
    <h3>Eje resuelto · ${nombres[f.tipo]} de ${f.carga} kN</h3>
    <ol><li>n = ${eje.por1000} × ${decimal(r.camiones, 2)} / 1000 = ${decimal(f.repeticiones, 2)}.</li>
    <li>R = ${f.carga} × ${e.LSF ?? 1.1} / (${KIP} × ${P0[f.tipo]}) = ${decimal(f.rel, 5)}.</li>
    <li>SR = ${decimal(r.esfuerzo[f.tipo], 5)} / ${e.MR} × R^0,94 = ${decimal(f.relacion, 5)}.
      N de fatiga = ${admisible(f.Nfatiga)}. Daño = ${porcentaje(f.fatiga)} %.</li>
    <li>x = R² × 10^${decimal(r.factorErosion[f.tipo], 5)} / 41,35 − 9 = ${decimal(f.x, 4)}.
      N de erosión = ${admisible(f.Nerosion)}. Daño = ${porcentaje(f.erosion)} %.</li></ol>`;
}

function memoriaPcaHtml(e, r, meta) {
  const detalle = detallePca(e, r) + '<h3>Daño según el espesor</h3>' + curvaPca(r)
    + tablaVial(r.curva.map(p => [p.h, decimal(p.fatiga), decimal(p.erosion)]), ['h (mm)', 'Fatiga %', 'Erosión %'], 'desempeno');
  return documentoPavimento('pca', e, r, meta, [
    e.subbase && 'MUST. Se interpola k combinado entre las filas de k de subrasante y columnas de espesor de subbase. Se toma 100 mm como 4 pulgadas.',
    '1 pulgada = 25,4 mm. 1 psi/pulgada = 0,2713 MN/m³. 1 psi = 0,00689476 MPa. 1 kip = 4,4482216 kN.',
    e.transito.camiones == null && 'MUST, tabla 6.12. Camiones = TPDC × (1 + crecimiento/100)^(años/2) × dirección × carril × 365 × años.',
    'n = frecuencia × camiones / 1000. R = carga × LSF / P₀ en unidades iguales. SR = (σeq / módulo de rotura MR) × R^0,94.',
    'Packard y Tayabji. Si SR ≥ 0,55, Nf = 10^(11,737 − 12,077 SR). Si 0,45 < SR < 0,55, Nf = [4,2577/(SR − 0,4325)]^3,268. Si SR ≤ 0,45, Nf ilimitado.',
    'Erosión. x = R² × 10^FE / 41,35 − 9. Si x ≤ 0, Ne ilimitado. Si x > 0, log₁₀(C₂ Ne) = 14,524 − 6,777 x^0,103. C₂ = ' + (e.berma ? '0,94 con berma.' : '0,06 sin berma.'),
    'Daño (%) = 100 × Σ(n/N) para cada mecanismo. Un N ilimitado aporta cero.',
    e.modo === 'dimensionar' && 'Se busca el primer espesor que cumple entre 110 y 350 mm en pasos de 10 mm.',
  ], filasPca(r), 'PCA 1984 exige fatiga y erosión ≤ 100 % cada una.', detalle,
  { entradaHtml: entradaPca(e), subtitulo: 'Pavimento rígido · PCA 1984', metodo: 'PCA 1984 · Espectro de cargas por grupo de ejes.' });
}

module.exports = { memoriaPcaHtml, filasPca, tablaEjes, seccionPca, curvaPca, colores, nombres, porcentaje };
