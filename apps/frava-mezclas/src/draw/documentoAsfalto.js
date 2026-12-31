const { num, documentoHtml, metodoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { magnitudes, categorias } = require('../calc/asfaltoTablas');
const { desarrolloAsfalto } = require('./desarrolloAsfalto');
const { secciones } = require('./graficasMezclas');
const { graficasAsfalto } = require('./graficasAsfalto');
const { OBRAS } = require('../ui/menu');
const { expo } = require('../../app.json');

const invias = ['< 0.5', '0.5 a 5', '> 5'];
const propiedades = ['pb', 'gmb', 'gmm', 'va', 'vma', 'vfa', 'vbe', 'pbe', 'estabilidad', 'flujo', 'densidad'];
const rotulo = k => magnitudes[k].join(' ').trim();
const fila = t => propiedades.map(k => num(t[k], ['gmb', 'gmm'].includes(k) ? 3 : k === 'densidad' ? 1 : 2));
const dosis = r => [
  ['Material', 'kg/m³', 'kg/t', ...(r.dosificacion[0]?.total != null ? ['Total kg'] : [])],
  ...r.dosificacion.map(m => [
    m.nombre,
    num(m.m3, 2),
    num(m.tonelada, 2),
    ...(m.total != null ? [num(m.total, 1)] : []),
  ]),
];
const resultados = r => [propiedades.map(rotulo), ...r.contenidos.map(fila), ...(r.diseno ? [fila(r.diseno)] : [])];
const rango = r => (r.intervalo ? r.intervalo.map(v => num(v, 3)).join(' – ') + ' %' : 'Sin intervalo común');
function controles(r, d) {
  if (!r.diseno) return [['Va de diseño', 'Sin cruce', '4 %', 'No cumple']];
  const filas = r.controles.map(({ k, min, max, estado }) => {
    const [nombre, u] = magnitudes[k],
      x = r.diseno[k];
    const fuente =
      d.limites?.[k + 'Min'] != null || d.limites?.[k + 'Max'] != null
        ? 'Pliego'
        : d.criterio === 'invias'
          ? 'INVÍAS 450-10'
          : 'MS-2';
    const dec = k === 'flujo' || k === 'estabilidad' ? 3 : 2;
    return [
      nombre + ' · ' + fuente,
      num(x, dec) + ' ' + u,
      (max == null ? '≥ ' + num(min, dec) : num(min, dec) + ' – ' + num(max, dec)) + ' ' + u,
      estado,
      k === 'llenanteLigante' ? null : Math.max(min / x, max ? x / max : 0),
    ];
  });
  if (d.huso)
    filas.push([
      'Granulometría',
      r.fuera.length ? 'Fuera del huso' : 'Dentro del huso',
      'Pliego',
      r.fuera.length ? 'No cumple' : 'Cumple',
    ]);
  return filas;
}
function csvAsfalto(r) {
  const [cab, ...filas] = resultados(r);
  const datos = [
    ['Serie', ...cab],
    ...filas.map((f, i) => [i < r.contenidos.length ? 'Ensayo' : r.cumple ? 'Óptimo' : 'Referencia', ...f]),
    ['Veredicto', r.cumple ? 'Cumple' : 'No cumple'],
    ['Intervalo Pb', rango(r)],
    ...(r.diseno
      ? [
          ['Llenante/ligante efectivo', num(r.diseno.llenanteLigante, 3)],
          ['Estabilidad/flujo (kN/mm)', num(r.diseno.relacion, 3)],
        ]
      : []),
    ...dosis(r),
  ];
  return (
    '\uFEFF' +
    datos
      .map(f =>
        f
          .map(
            v =>
              '"' +
              String(v)
                .replace(/^([\s]*[=+@-])/, "'$1")
                .replace(/"/g, '""') +
              '"',
          )
          .join(';'),
      )
      .join('\r\n') +
    '\r\n'
  );
}

function documentoAsfalto(d, { resultado: r, avisos, notas }, meta = {}) {
  const inv = d.criterio === 'invias',
    q = r.diseno,
    t = d.transito ?? 'pesado';
  const fuente = inv ? 'INVÍAS 2022, tabla 450-10' : 'MS-2, 6.ª ed., según UN-06, diap. 19–20';
  const generales = [
    ['Criterio', inv ? 'INVÍAS 2022' : 'MS-2', ''],
    ['Tránsito', inv ? invias[categorias.indexOf(t)] : t, inv ? 'millones de ejes' : ''],
    ...(inv ? [['Capa', d.capa ?? 'rodadura', '']] : []),
    ['Gb', d.gb, ''],
    ['Gsa', d.gsa, ''],
    ...(d.rice
      ? [
          ['Pb Rice', d.rice.pb, '%'],
          ['Gmm Rice', d.rice.gmm, ''],
        ]
      : [['Gse', d.gse, '']]),
    ['F', r.inicial.F, '%', d.F == null ? 'Por defecto · UN-06, diap. 5–6' : 'Ingresado'],
    ['Área', d.area, 'm²'],
    ['Espesor', d.espesor, 'cm'],
    ['Desperdicio', d.desperdicio, '%'],
    ...Object.entries(r.limites).map(([clave, x]) => {
      const k = clave.slice(0, -3);
      return [
        clave === 'golpes'
          ? 'Golpes por cara'
          : magnitudes[k][0] +
            (clave.endsWith('Min') ? ' mín.' : ' máx.') +
            (k === 'vma' && r.variable ? ' a Va 4 %' : ''),
        d.limites?.[clave] != null ? x : num(x),
        magnitudes[k]?.[1] ?? '',
        d.limites?.[clave] != null ? 'Ingresado' : 'Por defecto · ' + fuente,
      ];
    }),
  ]
    .filter(f => f[1] != null)
    .map(([n, v, u, o = 'Ingresado']) => [n, v, u, o]);
  const tamices = Object.keys(r.granulometria)
    .map(Number)
    .sort((a, b) => b - a);
  const [cab, ...filas] = resultados(r),
    [material, ...masas] = dosis(r);
  const metodo = metodoHtml([
    'MS-2, 6.ª ed., según UN-06, diap. 5–6. P = 0.035·a + 0.045·b + K·c + F. Se usan los tamices de 2.36 y 0.075 mm.',
    'UN-05, diap. 24–33. Gsb = ΣPi / Σ(Pi/Gi). Gse ingresada o por Rice. Gse = (100 − Pb)/(100/Gmm − Pb/Gb). Gmb = A/(S − W). Se usa el Gmb medio para Va, VMA y VFA.',
    'UN-05, diap. 24–33. Va = 100·(1 − Gmb/Gmm). VMA = 100 − Gmb·(100 − Pb)/Gsb. VFA = 100·(VMA − Va)/VMA.',
    'MS-2, 6.ª ed., según UN-06, diap. 16. Estabilidad corregida = lectura × factor del volumen redondeado en cm³.',
    fuente +
      '. UN-06, diap. 21–22. Interpolación lineal a Va = 4 % y selección del Pb admisible más próximo. Llenante/ligante = pasa 0.075 mm / Pbe, orientativo.',
    'UN-06, diap. 30–34. Ventana de diseño con VMA de referencia a Va de 4 %.',
  ]);
  return documentoHtml({
    app: 'Mezclas',
    prefijo: 'FMZ',
    tipo: 'asfalto',
    entrada: d,
    meta: { ...meta, proyecto: meta.proyecto || 'Mezclas', version: expo.version },
    titulo: OBRAS.find(o => o.id === 'asfalto').titulo,
    subtitulo: fuente,
    avisos,
    notas,
    controles: controles(r, d),
    resumen: [
      [r.cumple ? 'Pb óptimo' : 'Pb de referencia', num(q?.pb, 2), '%'],
      ['Densidad', num(q?.densidad, 1), 'kg/m³'],
      ['TMN', num(r.tmn, 2), 'mm'],
      ['Golpes por cara', r.golpes, ''],
    ],
    css: '.marshall{font-size:8pt} .marshall td,.marshall th{padding:3px 2px} figure{margin:10px 0}',
    secciones: `<h2>Datos de entrada</h2><h3>Datos generales</h3>${tablaVial(generales, ['Dato', 'Valor', 'Unidad', 'Origen'])}
    ${tablaVial(
      d.aridos.map(a => [a.nombre, a.proporcion, a.gsb]),
      ['Árido', 'Proporción (%)', 'Gsb'],
    )}
    ${tablaVial(
      tamices.map(t => [
        t,
        ...d.aridos.map(a => a.pasa[t]),
        num(r.granulometria[t], 2),
        d.huso?.[t]?.join(' – ') ?? '—',
      ]),
      ['Tamiz (mm)', ...d.aridos.map(a => a.nombre + ' (%)'), 'Combinada (%)', 'Huso (%)'],
    )}
    <h3>Briquetas · lecturas sin corregir en SI</h3>
    ${tablaVial(
      d.briquetas.map(b => [b.pb, b.aire, b.agua, b.sss, num(b.estabilidad), num(b.flujo)]),
      ['Pb (%)', 'Aire (g)', 'Agua (g)', 'SSS (g)', 'Estabilidad (kN)', 'Flujo (mm)'],
    )}
    <h2>Método y ecuaciones</h2>${metodo}${desarrolloAsfalto(d, r)}
    <h2>Resultados</h2><p>Gsb ${num(r.gsb)} · Gse ${num(r.gse)} · Pba ${num(r.pba, 2)} % · Pb inicial ${num(r.inicial.pb, 2)} % · Pb a Va 4 % ${num(r.pb4, 2)} %.</p>
    <p>Intervalo de Pb · ${rango(r)}. ${q ? (r.cumple ? 'Óptimo' : 'Referencia sin cumplimiento') + ' en la última fila.' : 'Sin diseño.'}</p>
    ${tablaVial(filas, cab, 'marshall')}${q ? '<h3>Dosificación</h3>' + tablaVial(masas, material) : ''}`,
    detalle: secciones('asfalto', [{ entrada: d, resultado: r, ok: true }]) + graficasAsfalto(d, r),
  });
}
module.exports = { documentoAsfalto, csvAsfalto, controles, resultados, dosis, rango, invias };
