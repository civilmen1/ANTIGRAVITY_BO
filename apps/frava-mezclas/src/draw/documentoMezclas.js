const { marcas, texto, linea } = require('./ejes');
const { TINTA } = require('../../../frava-canal/src/draw/vista3d');
const { desarrolloMezclas } = require('./desarrollo');
const { num, control, deDetalle, documentoHtml, metodoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { expo } = require('../../app.json');
const { nombres, reglas } = require('../calc/resistenciaMedia');
const { fuentes } = require('../calc/tablas');
const { base, exposicionBase } = require('../calc/mezcla');
const { campos, valor, columnasPrueba, titulosPrueba } = require('../ui/datos');
const { OBRAS } = require('../ui/menu');
const { secciones, graficasMezclas } = require('./graficasMezclas');
const { volumenes, materiales, colores } = require('./vistasMezclas');
const filas = require('./filas');

const metodo = [
  'ACI 318-08 según NSR-10 C.5.3, pp. 82–84 del PDF. Sin registro suficiente, f’cr = f’c + 7 para f’c < 21 MPa, f’c + 8.3 entre 21 y 35 MPa y 1.10·f’c + 5 por encima. APNB 1225001-2 R5.4.1, pp. 34–35, usa f’c + 8.5 solo hasta 35 MPa.',
  'Con desviación y n ≥ 15, ACI y APNB R5.3.2 usan el mayor de f’c + 1.34s y f’c + 2.33s − 3.5 (para más de 35 MPa, el segundo es 0.90f’c + 2.33s). s = desviación × factor interpolado de C.5.3.1.2 (15/20/25/30 ensayos → 1.16/1.08/1.03/1). Desde 30, factor 1.',
  'Terminología CBH-87 (UPV y CHARCAS). fcm en MPa según ejecución media, buena o muy buena, respectivamente, es 1.50fck + 2, 1.35fck + 1.5 o 1.20fck + 1.',
  'Agua W sin aire · ' + fuentes.agua_sin_aire + '. Con aire · ' + fuentes.agua_con_aire + '. Para grava rodada se descuentan 18 o 15 kg/m³ respectivamente antes de reducir por aditivo (Videla, nota de tabla 31).',
  'Aire · ' + fuentes.aire + '. Asentamiento · ' + fuentes.asentamiento + '. a/c por interpolación · ' + fuentes.ac + '. Durabilidad · NSR-10 C.4.3.1, PDF pp. 72–75 y C.4.4.1, PDF p. 77. C = máx(Cmín, W / mín(a/c por resistencia, a/c máxima)).',
  'NSR-10 C.4.3.1, pp. 74 y 76. En S1 se admite también la clase superior S2. MS y HS incluyen IP e IS con la designación correspondiente (escoria menor del 70 % en IS). Expansión ASTM C1012 según C.4.5.1 y adiciones según C.4.4.2, p. 78. Cloruros en porcentaje de la masa de cemento.',
  'TMN ≤ mín(dimensión mínima/5, 3·separación libre/4, espesor de losa/3), según geometría disponible (ACI 318-08 §3.3.2). Grava seca G = volumen interpolado por finura × (1 + ajuste/100) × peso compactado. Fuente · ' + fuentes.volumenGrueso + '.',
  'Arena seca A = ρa·(1 − W/1000 − C/ρc − G/ρg − aire/100). Por peso, A = densidad fresca − W − C − G (' + fuentes.densidadFresca + '). Los datos de ensayo sustituyen los valores tabulados correspondientes.',
  'CHARCAS, hoja Método ACI. Para cada árido de masa seca M, masa húmeda = M·(1 + humedad/100). Agua por añadir = W − Σ M·(humedad − absorción)/100. Por bolsa se multiplica por 50/C. Litros sueltos = 1000·M·50/(C·peso suelto). Totales por volumen con desperdicio y bolsas redondeadas hacia arriba.',
];

function grafico(d, r) {
  const series = reglas.map(k => r.dosificaciones[k] && volumenes(d, r, r.dosificaciones[k]));
  const max = Math.max(...series.map(s => s ? s.reduce((a, b) => a + b, 0) : 0));
  const escala = 485 / Math.max(1000, max);
  const eje = marcas(0, Math.max(1000, max), 1).map(v => {
    const x = 134 + v * escala;
    return linea([[x, 171], [x, 175]]) + texto(x, 190, num(v, 1));
  }).join('');
  const barras = series.map((serie, i) => {
    let x = 134;
    const tramos = serie?.map((v, j) => {
      const ancho = v * escala;
      const rect = '<rect x="' + x + '" width="' + ancho + '" height="21" fill="' + colores[j] + '" stroke="' + TINTA + '"/>';
      x += ancho;
      return rect;
    }).join('');
    // Se rotulan bajo la barra para que incluso el aire (desde 0.5 %) sea legible.
    const rotulos = materiales.map((nombre, j) =>
      '<text x="' + (134 + j * 103) + '" y="40">' + nombre + ' ' + num(serie?.[j], 1) + '</text>');
    return '<g transform="translate(0 ' + (i * 57 + 5) + ')"><text y="16">' + nombres[reglas[i]] +
      '</text>' + (tramos ? tramos + rotulos.join('') : '<text x="134" y="16">Sin dosificación</text>') + '</g>';
  });
  return '<figure><figcaption>Volúmenes absolutos en L por m³ · componentes de izquierda a derecha</figcaption>' +
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 650 216" width="100%" font-size="13">' +
    barras.join('') + linea([[134, 171], [619, 171]]) + eje +
    texto(350, 211, 'Volumen (L/m³)' + (max ? ' · máximo total ' + num(max, 1) : '')) + '</svg></figure>';
}

function entradas(d, multiple, r) {
  const efectivos = { ...base, ...d, exposicion: { ...exposicionBase, ...d.exposicion } };
  const tabla = [];
  for (const [ruta, nombre, unidad, lista] of campos) {
    if (multiple && ['fc', 'uso'].includes(ruta)) continue;
    if (ruta === 'modoCloruros' || (ruta.startsWith('cementante.') && valor(d, ruta) == null)) continue;
    const v = valor(efectivos, ruta) ?? (/\.(humedad|absorcion)$/.test(ruta) ? 0 : undefined);
    const texto = lista?.find(([k]) => k === (v ?? null))?.[1] ?? v;
    if (texto != null) tabla.push([nombre, texto, unidad, valor(d, ruta) === undefined ? 'Por defecto · FRAVA Mezclas' : 'Ingresado']);
  }
  if (d.ensayo?.aire == null) tabla.push(['Aire de tabla', r.aire, '%', 'Por defecto · ' + fuentes.aire]);
  return tablaVial(tabla, ['Dato', 'Valor', 'Unidad', 'Origen']);
}

function documentoMezclas(casos, datos = {}) {
  const multiple = casos.length > 1;
  const { entrada: d, resultado: r } = casos[0];
  const { id, titulo } = OBRAS.find(o => o.id === (multiple ? 'catalogo' : 'diseno'));
  const meta = { ...datos, proyecto: datos.proyecto || 'Mezclas', version: expo.version };
  const regla = d.regla ?? 'aci';
  const resultados = multiple ? tablaVial(filas.catalogo(casos), filas.columnas) :
    tablaVial(filas.comparacion(r), filas.cabecera, 'comparacion');
  const controles = casos.flatMap(c => verificaciones(c).map(([t, ...resto]) =>
    [(multiple ? 'H-' + c.entrada.fc + ' · ' : '') + t, ...resto]));
  const mensajes = casos.flatMap(c => c.avisos.map(a => (multiple ? 'H-' + c.entrada.fc + ' · ' : '') + a));
  const html = documentoHtml({ app: 'Mezclas', prefijo: 'FMZ', titulo, meta, tipo: id, entrada: casos.map(c => c.entrada), subtitulo: 'Dosificación de hormigones',
    controles, comparativa: multiple ? 'Catálogo de hormigones' : '',
    resumen: multiple ? [['Hormigones', casos.length], ['Cumplen', casos.filter(c => c.resultado.cumple).length]]
      : [['Resistencia', d.fc, 'MPa'], ['Cemento', num(r.dosificaciones[regla]?.cemento, 1), 'kg/m³'], ['Agua de diseño', num(r.agua, 1), 'kg/m³']],
    css: `.comparacion tr>:nth-child(${3 + reglas.indexOf(regla)}){font-weight:bold;border-left:1px solid}`,
    detalle: secciones(id, casos) + graficasMezclas(casos) + (multiple ? '' : grafico(d, r)),
    avisos: mensajes, notas: r.notas,
    secciones: `<h2>Datos de entrada</h2><h3>Datos generales</h3>${entradas(d, multiple, r)}
    ${multiple ? tablaVial(casos.map(c => [c.entrada.fc, c.entrada.uso]), ['Resistencia (MPa)', 'Uso']) : ''}
    ${d.pruebas?.length ? '<h3>Mezclas de prueba · NSR-10 C.5.3.3.2, pp. 85–86</h3>' +
      tablaVial(d.pruebas.map(p => columnasPrueba.map(k => p[k] ?? '—')), titulosPrueba) : ''}
    <h2>Método y ecuaciones</h2>${metodoHtml(metodo)}
    ${desarrolloMezclas(casos)}
    <h2>Resultados</h2><p>Regla elegida · ${nombres[regla]} · Origen de la a/c · ${r.origenAc} · Materiales en kg/m³. Agua de diseño ${num(r.agua, 1)} kg/m³,
    aire ${num(r.aire, 1)} %, grava compactada ${num(r.volumenGrava)} m³/m³. a/c máxima ${num(r.acMaximo)}.</p>${resultados}` });
  // Los controles sin razón de uso comparten las dos últimas celdas.
  return html.replace(/<td class="(ok|no|aviso)">([^<]+)<\/td><td><\/td>/g, '<td class="$1" colspan="2">$2</td>');
}

// Se conservan las filas originales para la planilla CSV.
function verificaciones(caso) {
  const { entrada: d, resultado: r } = caso;
  const k = d.regla ?? 'aci';
  const [resistencia, tamano] = filas.verificaciones(caso);
  const exposicion = Object.values({ ...exposicionBase, ...d.exposicion }).join(', ');
  const nombre = resistencia[0] + ' · NSR-10 C.4.3.1 · ' + exposicion;
  const agregado = tamano[0] + ' · ACI 318-08 §3.3.2';
  return [
    r.fcMinimo === 0 ? [nombre, d.fc + ' MPa', 'Sin exigencia', resistencia[2]]
      : control(nombre, d.fc, r.fcMinimo, 'MPa', resistencia[2], true, Number.isInteger(d.fc) ? 0 : 2, resistencia[1]),
    r.tmnMaximo == null ? [agregado, num(d.tmn, 2) + ' mm', tamano[1], 'No verificado']
      : deDetalle(control(agregado, d.tmn, r.tmnMaximo, 'mm', tamano[2])),
    ...filas.controlesDurabilidad(caso),
    [nombres[k], r.dosificaciones[k] ? 'Disponible' : 'Sin dosificación', 'Dosificación disponible', filas.estado(!!r.dosificaciones[k])],
  ];
}

module.exports = { documentoMezclas, verificaciones };
