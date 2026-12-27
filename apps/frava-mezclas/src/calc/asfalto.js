const { factores, categorias, criterios, magnitudes } = require('./asfaltoTablas');
const { interpolar } = require('./resistenciaMedia');

const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const suma = (lista, fn) => lista.reduce((s, x) => s + fn(x), 0);
const ajustar = (x, a, b) => Math.max(a, Math.min(b, x));
const eps = 1e-9;

function combinar(aridos, huso = {}) {
  exigir(Array.isArray(aridos) && aridos.length >= 1 && aridos.length <= 4, 'Ingrese de uno a cuatro áridos.');
  exigir(
    aridos.every(a => positivo(a.proporcion) && positivo(a.gsb)) &&
      Math.abs(suma(aridos, a => a.proporcion) - 100) < eps,
    'Gsb y proporciones deben ser positivos. Las proporciones deben sumar 100 %.',
  );
  const gsb = suma(aridos, a => a.proporcion) / suma(aridos, a => a.proporcion / a.gsb);
  aridos = aridos.map(a => ({
    ...a,
    pasa: Object.fromEntries(Object.entries(a.pasa).map(([t, p]) => [Number(t), p])),
  }));
  const tamices = [...new Set(aridos.flatMap(a => Object.keys(a.pasa).map(Number)))].sort((a, b) => b - a);
  exigir(
    tamices.includes(2.36) && tamices.includes(0.075),
    'Faltan tamices de 2.36 o 0.075 mm para calcular a, b y c.',
  );
  const granulometria = {};
  let tmn,
    maximo,
    tamizRetenido;
  for (const [i, t] of tamices.entries()) {
    for (const a of aridos) {
      const pasa = a.pasa[t];
      exigir(
        positivo(t) && Number.isFinite(pasa) && pasa >= 0 && pasa <= (i ? a.pasa[tamices[i - 1]] : 100),
        'Revise el tamiz de ' +
          t +
          ' mm en ' +
          a.nombre +
          '. El porcentaje que pasa debe estar entre 0 y 100 y no crecer al bajar la abertura.',
      );
    }
    const pasa = suma(aridos, a => a.proporcion * a.pasa[t]) / 100;
    granulometria[t] = pasa;
    if (pasa >= 100 - eps) maximo = t;
    if (!tmn && 100 - pasa > 10 + eps) {
      exigir(i > 0, 'Agregue el tamiz superior para identificar el TMN.');
      tamizRetenido = t;
      tmn = tamices[i - 1];
    }
  }
  exigir(tmn, 'No se identifica el TMN. Revise los retenidos por tamiz.');
  const fuera = [];
  for (const [t, [min, max]] of Object.entries(huso)) {
    exigir(
      granulometria[t] != null && [min, max].every(Number.isFinite) && min >= 0 && min <= max && max <= 100,
      'Huso inválido o tamiz ausente en ' + t + ' mm.',
    );
    if (granulometria[t] < min - eps || granulometria[t] > max + eps) fuera.push(t);
  }
  return { gsb, tamizRetenido, tmn, maximo, granulometria, fuera };
}

function volumetria(pb, { gsb, gse }, gb) {
  const gmm = 100 / ((100 - pb) / gse + pb / gb);
  function propiedades(gmb) {
    const va = (100 * (gmm - gmb)) / gmm,
      vma = 100 - (gmb * (100 - pb)) / gsb;
    return { gmb, va, vma, vfa: (100 * (vma - va)) / vma, vbe: vma - va, densidad: gmb * 1000 };
  }
  return { gmm, propiedades };
}

function ensayos(briquetas, { gsb, gse, pba }, gb, avisos) {
  exigir(Array.isArray(briquetas), 'Ingrese la tabla de briquetas.');
  const grupos = new Map();
  for (const [i, b] of briquetas.entries()) {
    const { pb, aire, sss, agua, estabilidad, flujo } = b;
    const fila = 'Briqueta ' + (i + 1) + ' · ';
    exigir(
      [pb, aire, sss, agua, estabilidad, flujo].every(positivo) && pb < 100 && agua < aire && aire <= sss,
      fila + 'revise Pb, pesos (agua < aire ≤ SSS), flujo y estabilidad.',
    );
    const volumen = sss - agua,
      entero = Math.round(volumen);
    exigir(entero >= 406 && entero <= 625, fila + 'volumen fuera de 406 a 625 cm³.');
    const factor = factores.find(([hasta]) => entero <= hasta)[1];
    if (!grupos.has(pb)) grupos.set(pb, []);
    grupos.get(pb).push({ ...b, volumen, factor, gmb: aire / volumen, estabilidad: estabilidad * factor });
  }
  exigir(grupos.size >= 3, 'Se necesitan al menos tres contenidos distintos de asfalto.');
  if (grupos.size < 5 || [...grupos.values()].some(g => g.length < 3))
    avisos.push(
      'MS-2, 6.ª ed., según UN-06, diap. 5–6, recomienda cinco contenidos y tres briquetas por contenido.',
    );
  return [...grupos]
    .sort(([a], [b]) => a - b)
    .map(([pb, grupo]) => {
      const { gmm, propiedades } = volumetria(pb, { gsb, gse }, gb),
        pbe = pb - (pba * (100 - pb)) / 100;
      exigir(pbe > 0, 'Ligante efectivo no positivo. Revise Gse y Pb.');
      exigir(
        grupo.every(m => m.gmb <= gmm + eps),
        'Gmb supera Gmm a Pb ' + pb + ' %. Revise pesos, Gb y Gse.',
      );
      const media = k => suma(grupo, b => b[k]) / grupo.length;
      return {
        pb,
        gmm,
        pbe,
        ...propiedades(media('gmb')),
        estabilidad: media('estabilidad'),
        flujo: media('flujo'),
        muestras: grupo.map(b => ({ ...b, ...propiedades(b.gmb) })),
      };
    });
}

// En cada tramo los márgenes son afines. Para E/F se compara E con límite·F.
// Se conservan por separado las franjas disjuntas y los cruces puntuales.
function franjas(filas, margenes) {
  const tramos = [];
  for (let i = 1; i < filas.length; i++) {
    const a = filas[i - 1],
      b = filas[i];
    let min = a.pb,
      max = b.pb;
    for (const margen of margenes) {
      const u = margen(a),
        v = margen(b);
      if (u < -eps && v < -eps) {
        min = Infinity;
        break;
      }
      if (u < -eps || v < -eps) {
        const corte = ajustar(a.pb + ((b.pb - a.pb) * u) / (u - v), a.pb, b.pb);
        if (u < 0) min = Math.max(min, corte);
        else max = Math.min(max, corte);
      }
    }
    if (min > max + eps) continue;
    if (tramos.length && min <= tramos.at(-1)[1] + eps) tramos.at(-1)[1] = max;
    else tramos.push([min, Math.max(min, max)]);
  }
  return tramos;
}

function resolver(d, avisos, notas) {
  const {
    gb,
    rice,
    aridos,
    criterio = 'ms2',
    transito = 'pesado',
    capa = 'rodadura',
    F = 0.7,
    limites: pliego = {},
  } = d;
  const inv = criterio === 'invias',
    i = categorias.indexOf(transito);
  exigir(
    (inv || criterio === 'ms2') && i >= 0 && ['rodadura', 'intermedia', 'base'].includes(capa),
    'Revise criterio, tránsito y capa.',
  );
  const { area, espesor, desperdicio = 0 } = d;
  exigir(
    ((area == null && espesor == null) || (positivo(area) && positivo(espesor))) &&
      Number.isFinite(desperdicio) &&
      desperdicio >= 0,
    'Revise área, espesor y desperdicio.',
  );
  const r = combinar(aridos, d.huso);
  const { gsb, tmn, maximo, granulometria: g, fuera } = r;
  exigir(
    d.numeroTamices == null || Object.keys(g).length === d.numeroTamices,
    'Hay aberturas repetidas en la tabla de tamices.',
  );
  exigir(positivo(gb), 'Gb debe ser positivo.');
  if (rice) exigir(positivo(rice.pb) && rice.pb < 100 && positivo(rice.gmm), 'Revise Pb y Gmm del ensayo Rice.');
  const gse = rice ? (100 - rice.pb) / (100 / rice.gmm - rice.pb / gb) : d.gse;
  exigir(positivo(gse) && gse > gsb && (d.gsa == null || gse < d.gsa), 'Gse debe superar Gsb y ser menor que Gsa.');
  if (d.gsa == null) notas.push('Sin Gsa no se verifica la cota superior de Gse.');
  const pba = ((100 * (gse - gsb)) / (gsb * gse)) * gb;
  exigir(Number.isFinite(F) && F >= 0 && F <= 2, 'F debe estar entre 0 y 2 %.');
  const a = 100 - g[2.36],
    c = g[0.075],
    b = g[2.36] - c;
  const K =
    c > 15
      ? null
      : interpolar(
          [
            [0, 0.2],
            [5, 0.2],
            [6, 0.18],
            [10, 0.18],
            [11, 0.15],
            [15, 0.15],
          ],
          c,
        );
  if (K == null) avisos.push('Más de 15 % de finos. No aplica la fórmula de contenido inicial.');
  else if ((c > 5 && c < 6) || (c > 10 && c < 11)) avisos.push('K interpolado en un intervalo sin valor tabulado.');
  const inicial = { a, b, c, K, F, pb: K == null ? null : 0.035 * a + 0.045 * b + K * c + F };
  const contenidos = ensayos(d.briquetas, { gsb, gse, pba }, gb, avisos);
  const base = criterios(inv, i, tmn, maximo);
  if (inv && capa !== 'rodadura')
    exigir(
      pliego.vaMin != null && pliego.vaMax != null,
      'Para esta capa ingrese Va mínimo y máximo del pliego. UN-06 solo indica Va de rodadura.',
    );
  const limites = { ...base, ...pliego };
  exigir(positivo(limites.vmaMin), 'Tamaño sin VMA tabulado. Ingrese VMA mínimo del pliego.');
  exigir(
    Object.keys(pliego).every(k => Object.hasOwn(base, k)) &&
      Object.values(limites).every(x => Number.isFinite(x) && x >= 0) &&
      Number.isInteger(limites.golpes) &&
      limites.golpes > 0,
    'Revise los límites y los golpes del pliego.',
  );
  exigir(
    limites.vaMax < 100 &&
      limites.vfaMax <= 100 &&
      limites.vfaMin > 0 &&
      limites.vmaMin < 100 &&
      limites.flujoMax > 0,
    'Revise el dominio de los porcentajes y del flujo del pliego.',
  );
  const variable = !inv && pliego.vmaMin == null;
  const minimo = va => limites.vmaMin + (variable ? va - 4 : 0);
  if (variable)
    exigir(limites.vaMin >= 3 && limites.vaMax <= 5, 'Fuera de Va 3–5 % indique VMA mínimo del pliego.');
  const reglas = {};
  for (const k of ['va', 'vma', 'vfa', 'estabilidad', 'flujo', 'relacion', 'llenanteLigante']) {
    const min = limites[k + 'Min'],
      max = limites[k + 'Max'];
    if (min == null) continue;
    exigir(max == null || max >= min, 'Límites invertidos en ' + magnitudes[k][0] + '.');
    const diferencia = (p, x) => (k === 'relacion' ? p.estabilidad - x * p.flujo : p[k] - x);
    reglas[k] = [p => diferencia(p, k === 'vma' ? minimo(p.va) : min)];
    if (max != null) reglas[k].push(p => -diferencia(p, max));
  }
  // El mínimo variable solo está definido dentro del dominio de la tabla.
  if (variable) reglas.vma.push(p => p.va - 3, p => 5 - p.va);
  const { llenanteLigante, ...obligatorias } = reglas;
  const rangos = Object.fromEntries(Object.entries(obligatorias).map(([k, m]) => [k, franjas(contenidos, m)]));
  if (fuera.length) avisos.push('Ajuste la granulometría al huso en ' + fuera.join(' / ') + ' mm.');
  rangos.comun = fuera.length ? [] : franjas(contenidos, Object.values(obligatorias).flat());
  const cruces = franjas(contenidos, [p => p.va - 4, p => 4 - p.va]);
  const pb4 = cruces[0]?.[0] ?? null;
  if (cruces.length > 1 || cruces[0]?.[1] > pb4)
    avisos.push('Va = 4 % tiene más de una solución. Se tomó el primer cruce. Revise la serie de ensayos.');
  const distancia = t => pb4 == null ? 0 : Math.abs(ajustar(pb4, ...t) - pb4);
  const intervalo = [...rangos.comun].sort((a, b) => distancia(a) - distancia(b))[0] ?? null;
  const cumple = pb4 != null && !!intervalo;
  Object.assign(r, {
    gse,
    pba,
    inicial,
    contenidos,
    limites,
    golpes: limites.golpes,
    pb4,
    rangos,
    intervalo,
    cumple,
    variable,
    diseno: null,
    dosificacion: [],
    controles: [],
  });
  if (pb4 == null) {
    avisos.push(
      'Los ensayos no encierran Va = 4 %. Ensaye contenidos de asfalto ' +
        (contenidos[0].va > 4 ? 'mayores' : 'menores') +
        '.',
    );
    return r;
  }
  function leer(pb) {
    const p = { pb };
    for (const k of ['gmb', 'gmm', 'va', 'vma', 'vfa', 'vbe', 'pbe', 'estabilidad', 'flujo'])
      p[k] = interpolar(
        contenidos.map(q => [q.pb, q[k]]),
        pb,
      );
    return { ...p, densidad: p.gmb * 1000, relacion: p.estabilidad / p.flujo, llenanteLigante: c / p.pbe };
  }
  const objetivo = leer(pb4);
  const elegido = cumple ? ajustar(pb4, ...intervalo) : pb4;
  const q = elegido === pb4 ? objetivo : leer(elegido);
  r.diseno = q;
  const fallan = Object.keys(obligatorias).filter(k => reglas[k].some(fn => fn(objetivo) < -eps));
  if (fallan.length)
    avisos.push(
      (cumple ? 'Se desplazó el óptimo por ' : 'Sin intervalo común. Rediseñe por ') +
        fallan.map(k => magnitudes[k][0]).join(', ') +
        '.',
    );
  if (!cumple) {
    if (fallan.includes('estabilidad'))
      avisos.push('Estabilidad baja. Revise la trabazón del árido y la granulometría.');
    if (q.va < limites.vaMin || q.vfa > limites.vfaMax)
      avisos.push('Vacíos bajos. Revise el exceso de ligante o finos.');
    if (q.va > limites.vaMax || q.vfa < limites.vfaMin)
      avisos.push('Vacíos altos. Revise la compactación y el contenido de ligante.');
    if (fallan.includes('flujo')) avisos.push('Flujo fuera de rango. Revise el ligante y la compactación.');
    if (fallan.includes('relacion')) avisos.push('Revise la relación entre estabilidad corregida y flujo.');
    if (fallan.includes('vma')) avisos.push('VMA bajo. Revise la distribución de tamaños de los áridos.');
  }
  r.controles = Object.entries(reglas).map(([k, tests]) => {
    const pasa = tests.every(fn => fn(q) >= -eps);
    const aviso = !pasa && k === 'llenanteLigante';
    if (aviso) avisos.push('Relación llenante/ligante efectivo fuera del rango orientativo.');
    return {
      k,
      min: k === 'vma' ? minimo(q.va) : limites[k + 'Min'],
      max: limites[k + 'Max'],
      estado: pasa ? 'Cumple' : aviso ? 'Aviso' : 'No cumple',
    };
  });
  const materiales = [
    ['Asfalto', q.pb],
    ...aridos.map((a, i) => [a.nombre || 'Árido ' + (i + 1), ((100 - q.pb) * a.proporcion) / 100]),
  ];
  r.dosificacion = materiales.map(([nombre, p]) => {
    const m3 = (q.densidad * p) / 100;
    return {
      nombre,
      m3,
      tonelada: 10 * p,
      ...(area && { total: ((m3 * area * espesor) / 100) * (1 + desperdicio / 100) }),
    };
  });
  return r;
}

function calcularAsfalto(d) {
  const avisos = [],
    notas = [
      'Contraste los límites de ' +
        (d?.criterio === 'invias' ? 'INVÍAS 2022, tabla 450-10' : 'MS-2, 6.ª ed., según UN-06, diap. 19–20') +
        ' con el pliego del proyecto y la especificación de la ABC.',
    ];
  try {
    const resultado = resolver(d, avisos, notas);
    JSON.stringify(resultado, (_, v) => {
      exigir(
        typeof v !== 'number' || Number.isFinite(v),
        'Resultado fuera del dominio físico. Revise los ensayos.',
      );
      return v;
    });
    return { ok: true, errores: [], avisos, notas, resultado };
  } catch (e) {
    return {
      ok: false,
      errores: [e instanceof TypeError ? 'Complete los datos de los áridos y las briquetas.' : e.message],
      avisos,
      notas,
      resultado: null,
    };
  }
}
module.exports = { calcularAsfalto, volumetria };
