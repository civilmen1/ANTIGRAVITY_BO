const { enRango } = require('../../../frava-agua/src/calc/tanque');
const { repeticionesFatiga } = require('./losa');
const tablas = require('./tablasPca');

// Unidades originales de las tablas PCA 1984 y MUST.
const PCI = 0.2713, PSI = 0.00689476, KIP = 4.4482216, PLG = 25.4;
const P0 = { simple: 18, tandem: 36, tridem: 54 };
const tipos = Object.keys(P0);
const notas = [
  'PCA 1984, tablas 6a a 8b y fatiga de Packard y Tayabji según Vásquez Varela (DAP-05). Subbases y crecimiento según Universidad Mustansiriyah (MUST, Huang 2004).',
  'Las ecuaciones expresan algebraicamente los nomogramas de fatiga y erosión. El exponente 0,94, el divisor 41,35 y C2 se contrastaron con las lecturas de las figuras 5, 6a y 6b. No figuran explícitamente en los cursos.',
  'El proyecto proporciona el espectro de ejes y los límites legales de carga.',
  'No incluye tablas simplificadas por categoría de tránsito, subbase de hormigón pobre, alabeo ni conversión de CBR a k.',
];

function intervalo(xs, x) {
  const i = xs.findIndex((v, j) => j > 0 && x <= v + 1e-9);
  if (i < 1 || x < xs[0] - 1e-9) return null;
  const f = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  return [[i - 1, 1 - f], [i, f]];
}

function bilineal(xs, ys, matriz, x, y) {
  const filas = intervalo(xs, x), columnas = intervalo(ys, y);
  if (!filas || !columnas) return null;
  let valor = 0;
  for (const [i, a] of filas) {
    for (const [j, b] of columnas) {
      if (matriz[i][j] == null) return null;
      valor += matriz[i][j] * (a * b);
    }
  }
  return valor;
}

function reaccionPca(k, subbase) {
  if (!enRango(k, 5, 200)) return null;
  let pci = k / PCI;
  if (subbase != null) {
    if (!['granular', 'cemento'].includes(subbase.tipo) || !enRango(subbase.espesor, 100, 310)) return null;
    const t = tablas.subbase[subbase.tipo];
    pci = bilineal(t.k, t.espesores, t.valores, pci, Math.max(4, subbase.espesor / PLG));
  }
  return enRango(pci, 50 - 1e-9, 700 + 1e-9) ? (subbase ? pci * PCI : k) : null;
}

function totalCamiones(tr, errores) {
  if (tr?.camiones != null) {
    if (!enRango(tr.camiones, 1, 1e9)) errores.push('Ingresa entre 1 y 1000 millones de camiones.');
    return tr.camiones;
  }
  const { tpdc, crecimiento = 0, direccion = 0.5, carril = 1, anios = 20 } = tr ?? {};
  if (!enRango(tpdc, 0.1, 50000)) errores.push('TPDC debe estar entre 0,1 y 50 000.');
  if (!enRango(crecimiento, 0, 15) || !enRango(anios, 1, 40)) errores.push('Usa crecimiento de 0 a 15 % y periodo de 1 a 40 años.');
  if (![direccion, carril].every(v => enRango(v, 0.3, 1))) errores.push('Dirección y carril deben estar entre 0,3 y 1.');
  if (!errores.length) return tpdc * (1 + crecimiento / 100) ** (anios / 2) * direccion * carril * 365 * anios;
}

function validarEjes(ejes) {
  if (!Array.isArray(ejes) || !enRango(ejes.length, 1, 60)) return ['Ingresa de 1 a 60 filas de ejes.'];
  return ejes.flatMap((e, i) => tipos.includes(e?.tipo) && enRango(e.carga, 5, 900) && enRango(e.por1000, 0, 5000)
    ? [] : ['Fila ' + (i + 1) + ' · Usa simple, tándem o trídem, de 5 a 900 kN y de 0 a 5000 ejes por 1000 camiones.']);
}

function analizar({ berma, juntas, kDiseno, MR, LSF, camiones, ejes }, h) {
  const b = berma ? 'conBerma' : 'sinBerma';
  const esfuerzo = {}, factorErosion = {};
  for (const tipo of tipos) {
    esfuerzo[tipo] = bilineal(tablas.espesores, tablas.k.esfuerzo, tablas.esfuerzo[b][tipo], h / PLG, kDiseno / PCI) * PSI;
    factorErosion[tipo] = bilineal(tablas.espesores, tablas.k.erosion, tablas.erosion[juntas][b][tipo], h / PLG, kDiseno / PCI);
  }
  let fatiga = 0, erosion = 0;
  const filas = ejes.map(({ tipo, carga, por1000 }) => {
    const rel = carga * LSF / KIP / P0[tipo];
    const repeticiones = por1000 * camiones / 1000;
    const relacion = esfuerzo[tipo] / MR * rel ** 0.94;
    const Nfatiga = repeticionesFatiga(relacion);
    const x = rel ** 2 * 10 ** factorErosion[tipo] / 41.35 - 9;
    const Nerosion = x <= 0 ? null : 10 ** (14.524 - 6.777 * x ** 0.103) / (berma ? 0.94 : 0.06);
    const f = Nfatiga == null ? 0 : 100 * repeticiones / Nfatiga;
    const e = Nerosion == null ? 0 : 100 * repeticiones / Nerosion;
    fatiga += f;
    erosion += e;
    return { tipo, carga, repeticiones, relacion, Nfatiga, Nerosion, fatiga: f, erosion: e, rel, x };
  });
  return { h, esfuerzo, factorErosion, filas, fatiga, erosion, cumple: fatiga <= 100 && erosion <= 100,
    rige: fatiga >= erosion ? 'fatiga' : 'erosion' };
}

function calcularPca(datos) {
  const { MR, LSF = 1.1, k, subbase, berma = false, juntas = 'pasadores', modo = 'verificar', h, transito, ejes } = datos ?? {};
  const errores = validarEjes(ejes), avisos = [];
  const kDiseno = reaccionPca(k, subbase);
  const camiones = totalCamiones(transito, errores);
  if (kDiseno == null) errores.push('k o subbase fuera de tabla. Ingresa directamente el k combinado de 13,565 a 189,91 MN/m³ sin subbase.');
  if (!enRango(MR, 2.5, 7)) errores.push('El módulo de rotura debe estar entre 2,5 y 7 MPa.');
  if (!enRango(LSF, 1, 1.5)) errores.push('LSF debe estar entre 1 y 1,5.');
  if (![true, false, 0, 1].includes(berma) || !['pasadores', 'trabazon'].includes(juntas)) errores.push('Revisa la berma y las juntas.');
  if (!['verificar', 'dimensionar'].includes(modo)) errores.push('Elige verificar o buscar espesor.');
  if (modo === 'verificar' && !enRango(h, 101.6, 355.6)) errores.push('Espesor fuera de tabla (101,6 a 355,6 mm).');
  if (errores.length) return { ok: false, resultado: null, errores, avisos, notas };

  const c = { kDiseno, camiones, MR, LSF, juntas, berma, ejes };
  const curva = [];
  for (let mm = 110; mm <= 350; mm += 10) {
    const { fatiga, erosion, cumple } = analizar(c, mm);
    curva.push({ h: mm, fatiga, erosion, cumple });
  }
  const espesor = modo === 'verificar' ? h : curva.find(p => p.cumple)?.h ?? null;
  const r = espesor == null ? { h: null, cumple: false } : analizar(c, espesor);
  if (!ejes.some(e => e.tipo === 'simple' && e.carga > 80 && e.por1000 > 0)) avisos.push('El espectro no incluye ejes simples de más de 80 kN.');
  if (r.h == null) avisos.push('Ningún espesor de la curva cumple. Se alcanzó el borde de la tabla sin extrapolar.');
  else if (r.h <= 110 || r.h >= 350) avisos.push('El espesor está en el borde de la tabla.');
  if (r.cumple && curva.some(p => !p.cumple && p.h < r.h && p.h >= r.h - 10)) {
    avisos.push('Margen de espesor menor a 10 mm. El punto inferior de la curva ya supera el 100 %.');
  }
  if (juntas === 'trabazon' && r.rige === 'erosion') avisos.push('Rige la erosión y no hay pasadores.');
  return { ok: true, resultado: { ...r, kDiseno, camiones, curva }, errores, avisos, notas };
}

module.exports = { calcularPca, reaccionPca, validarEjes, P0, KIP };
