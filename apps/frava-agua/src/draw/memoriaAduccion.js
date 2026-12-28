const { desarrolloAduccion } = require('./desarrolloRed');
const { MATERIALES, viscosidad } = require('../calc/tuberias');
const { svgPerfilAduccion, formatoBO: formato, progresiva } = require('./perfilAduccion');
const { esc, control, fila, documentoAgua, codigoDocumento, tablaTrazabilidad, tabla, seccionEntrada } = require('./documentoAgua');

const TITULO_MEMORIA = 'Memoria de aducción por gravedad';
function controlesAduccion(r) {
  if (!r.verificaciones?.length || !r.puntos.length) return [];
  const e = r.entrada;
  const material = MATERIALES[e.material];
  const interiores = r.puntos.filter(p => !p.extremo);
  const min = f => interiores.length ? formato(Math.min(...interiores.map(f))) + ' m' : 'Sin puntos interiores';
  // Cada cámara reinicia la piezométrica. Comparar cada recorrido hasta la descarga.
  let inicio = e.inicial;
  const cargas = [];
  for (const [i, p] of r.puntos.entries()) {
    const final = i === r.puntos.length - 1;
    if (!final && !(p.extremo && r.puntos[i + 1].x === p.x)) continue;
    const destino = final ? e.llegada + e.residual : p.tubo;
    cargas.push([inicio - p.piezo, inicio - destino]);
    inicio = destino;
  }
  const pendiente = Math.min(...e.perfil.slice(1).map(([x, z], i) =>
    100 * Math.abs(z - e.perfil[i][1]) / (x - e.perfil[i][0])));
  const filas = r.verificaciones.map(v => [v.criterio + ' · ' + v.cita, v.ok ? 'Cumple' : 'Aviso']);
  const simple = (i, valor, limite, unidad, minimo, precision = 2) =>
    control(filas[i][0], valor, limite, unidad, filas[i][1], minimo, precision);
  const compuesta = (i, valor, limite) => [filas[i][0], valor, limite, filas[i][1]];
  // El motor verifica el menor margen. Mostrar las cargas de ese recorrido.
  const critica = cargas.reduce((a, b) => b[1] - b[0] < a[1] - a[0] ? b : a);
  const destino = critica === cargas.at(-1) ? 'la llegada' : 'CRP ' + (cargas.indexOf(critica) + 1);
  const controles = [
    control('Carga consumida hasta ' + destino + ' · ' + r.citas[e.metodo], critica[0], critica[1], 'm', filas[0][1]),
    ...(interiores.length ? [
      simple(1, Math.min(...interiores.map(p => p.pDin)), 2, 'm.c.a.', true),
      compuesta(2, min(p => p.pDin - p.D) + ' / ' + min(p => p.piezo - p.terreno), '≥ 2 m / ≥ 1 m'),
    ] : []),
    compuesta(3, r.tramos.map(t => formato(t.v)).join(' / ') + ' m/s', '0.30–' + (material?.vMax ?? e.vMax) + ' m/s'),
    simple(4, Math.max(...r.puntos.map(p => p.pEst)), 0.8 * e.presionTrabajo, 'm.c.a.', false),
    simple(5, pendiente, 0.04, '%', true, 4),
  ];
  if (filas[6]) controles.push(simple(6, e.estiaje, e.Qmaxd, 'L/s', true));
  return controles;
}

function puntosNotables(r) {
  const puntos = r.puntos;
  if (puntos.length <= 40) return puntos;
  const accesorios = new Set([...r.camaras, ...r.valvulasAire, ...r.purgas].map(({ x }) => x));
  const cambios = new Set(r.tramos.map(({ desde }) => desde));
  const magnitudes = ['terreno', 'pDin', 'pEst'];
  const extremos = new Set(magnitudes.flatMap((clave) => [
    puntos.reduce((a, b) => a[clave] <= b[clave] ? a : b),
    puntos.reduce((a, b) => a[clave] >= b[clave] ? a : b),
  ]));
  return puntos.filter((p, i) => i === 0 || i === puntos.length - 1
    || accesorios.has(p.x) || cambios.has(p.x) || extremos.has(p));
}

function memoriaAduccionHtml(r, meta = {}, entrada) {
  const e = r.entrada;
  const codigo = meta.codigo || codigoDocumento('ADU', e);
  const hw = e.metodo === 'hw';
  const material = MATERIALES[e.material];
  const tramos = (lista) => tabla(['Desde (m)', 'Hasta (m)', 'D interior (mm)', 'v (m/s)', 'J (m/m)', 'hf (m)'],
    lista.map((t) => [progresiva(t.desde), progresiva(t.hasta), formato(t.D * 1000), formato(t.v), formato(t.J, 5), formato(t.hf)]));
  const puntos = puntosNotables(r);
  const accesorios = [
    ...r.camaras.map((p) => ['Cámara rompe-presión', p]),
    ...r.valvulasAire.map((p) => ['Ventosa', p]),
    ...r.purgas.map((p) => ['Purga', p]),
  ].sort((a, b) => a[1].x - b[1].x);
  const contenido = r.puntos.length ? `
    <h2>Método y ecuaciones</h2>
    <table>${[
      ['Caudal Q', formato(e.Q), 'l/s'], ['Criterio de caudal', e.destino === 'tanque' ? 'Qmáx.d' : 'Qmáx.h'],
      ['Captación', formato(e.inicial), 'm'], ['Llegada', formato(e.llegada), 'm'], ['Residual requerida', formato(e.residual), 'm.c.a.'],
      ['Carga disponible', formato(e.H), 'm'], ['Material', material?.nombre], ['Presión de trabajo', formato(e.presionTrabajo), 'm.c.a.'],
      ['Recubrimiento', formato(e.recubrimiento), 'm'], ...(hw ? [['Coeficiente C', material?.C]] :
        [['Rugosidad k', formato(material?.k_mm), 'mm'], ['Temperatura', formato(e.temperatura), '°C'], ['Viscosidad ν', formato(viscosidad(e.temperatura) * 1e6, 3), '×10⁻⁶ m²/s']]),
      ...(e.estiaje == null ? [] : [['Caudal en estiaje', formato(e.estiaje), 'l/s'], ['Qmáx.d para estiaje', formato(e.Qmaxd), 'l/s']]),
    ].map((f) => fila(...f)).join('')}</table>
    <p class="eq">${hw
      ? 'Hazen-Williams: J = (Q/(0,2785·C·D^2,63))^(1/0,54); hf = J·L. 0,28 en el Reglamento, p. 148; 0,2785 constante SI.'
      : 'Darcy-Weisbach: hf = f·L·v²/(2g·D); Re = v·D/ν; f = 64/Re en régimen laminar, y Colebrook con semilla de Swamee-Jain en los demás casos.'}</p>
    <p>${esc(r.citas[e.metodo])}. Q en m³/s y D en m en las fórmulas. Se aplican pérdidas distribuidas (NB 689, 6.4.7.2, p. 48).</p>
    ${desarrolloAduccion(r)}
    <h2>Resultados</h2><h3>Perfil y tramos</h3><figure style="height:240px">${svgPerfilAduccion(r)}</figure>
    ${tramos(r.tramos)}
    ${r.combinacion ? `<h3>Alternativa con dos diámetros</h3><p>L₁ + L₂ = L; hf₁ + hf₂ = H. ${esc(r.combinacion.cita)}.</p>${tramos(r.combinacion.tramos)}` : ''}
    <h3>Puntos del perfil</h3>
    ${puntos.length < r.puntos.length ? `<p>${puntos.length} puntos notables de ${r.puntos.length} evaluados.</p>` : ''}
    ${tabla(['Progr. (m)', 'Terreno (m)', 'Solera (m)', 'Piezo. (m)', 'Estática (m)', 'P. din. (m.c.a.)', 'P. est. (m.c.a.)'],
      puntos.map((p) => [progresiva(p.x), ...[p.terreno, p.tubo, p.piezo, p.estatica, p.pDin, p.pEst].map((v) => formato(v))]))}
    <h2>Cámaras y válvulas</h2><p>${esc(r.citas.camaras)}. ${esc(r.citas.valvulas)}.</p>
    ${accesorios.length ? tabla(['Accesorio', 'Progresiva (m)', 'Cota (m)', 'D (mm)'],
      accesorios.map(([tipo, p]) => [tipo, progresiva(p.x), formato(p.cota), p.D == null ? '—' : formato(p.D * 1000)])) : '<p>Sin accesorios en el perfil calculado.</p>'}
    ${r.purgas.length ? '<p>' + esc(r.citas.desague) + '</p>' : ''}
    ${r.quiebres.length ? '<h3>Cambios de pendiente a revisar</h3>' +
      tabla(['Progresiva (m)', 'Solera (m)', 'Antes (%)', 'Después (%)'],
        r.quiebres.map(p => [progresiva(p.x), formato(p.cota), formato(p.antes, 4), formato(p.despues, 4)])) : ''}
    <h2>Golpe de ariete</h2>
    <p>a = √(K·9.80665/ρ)/√(1 + K·D·c/(E·e)). K y E en kgf/m². Tr = 2L/a. ${esc(r.citas.celeridad)}.</p>
    ${r.ariete.length ? `<p>e = ${formato(e.e * 1000)} mm · E = ${formato(e.E)} kgf/m² · c = ${formato(e.c)} · ρ = 1000 kg/m³.</p>
      ${tabla(['Desde (m)', 'Hasta (m)', 'a (m/s)', 'Tr (s)'], r.ariete.map((t) => [progresiva(t.desde), progresiva(t.hasta), formato(t.celeridad), formato(t.tiempoCritico)]))}
      <p>Celeridad equivalente: ${formato(r.celeridad)} m/s · Tr total: ${formato(r.tiempoCritico)} s.</p>`
      : e.e == null ? '<p>Celeridad no calculada: falta el espesor de la tubería e</p>'
        : '<p>Celeridad no calculada: falta el módulo de elasticidad del fabricante.</p>'}
    <p>${esc(r.citas.ariete)}.</p>` : '';
  return documentoAgua({ diseno: ['aduccion', r], titulo: TITULO_MEMORIA, subtitulo: 'NB 689 y su Reglamento · diciembre 2004', codigo, meta,
    avisos: [...r.errores, ...r.avisos],
    resumen: [['Caudal de diseño', formato(e.Q), 'L/s'], ['Diámetro', formato(r.D * 1000), 'mm']],
    secciones: seccionEntrada(entrada) + contenido + r.notas.map(n => '<p>' + esc(n) + '</p>').join(''),
    controles: controlesAduccion(r),
    detalle: `<p>Las comprobaciones interiores se evalúan en los puntos del perfil. Los extremos atmosféricos corresponden a las condiciones de borde. ${esc(r.citas.presion)}.</p>`, adicionales: r.puntos.length ? tablaTrazabilidad([
      ['caudal', 'Caudal de diseño', formato(e.Q), 'l/s'],
      [e.metodo, hw ? 'Pérdida por Hazen-Williams' : 'Pérdida por Darcy-Weisbach',
        formato(r.tramos.reduce((suma, t) => suma + t.hf, 0)), 'm'],
      ['velocidad', 'Velocidad por tramo', r.tramos.map((t) => formato(t.v)).join(' / '), 'm/s'],
      ['presion', 'Presión estática máxima', formato(Math.max(...r.puntos.map((p) => p.pEst))), 'm.c.a.'],
      ['piezo', 'Cota piezométrica de llegada', formato(r.puntos.at(-1).piezo), 'm'],
      ['recubrimiento', 'Recubrimiento sobre la clave', formato(e.recubrimiento), 'm'],
      ['pendiente', 'Pendiente longitudinal mínima de diseño', '0,04', '%'],
      ['camaras', 'Cámaras rompe-presión', r.camaras.length, 'unid.'],
      ['valvulas', 'Ventosas y purgas', `${r.valvulasAire.length} / ${r.purgas.length}`, 'unid.'],
      ['ariete', 'Tiempo crítico total', formato(r.tiempoCritico), 's'],
      ['celeridad', 'Celeridad equivalente', formato(r.celeridad), 'm/s'],
      ...(r.combinacion ? [['combinacion', 'Alternativa con dos diámetros',
        r.combinacion.tramos.map((t) => formato(t.D * 1000)).join(' / '), 'mm']] : []),
    ].map(([clave, dato, valor, unidad]) => ({ dato, valor, unidad, fuente: r.citas[clave] }))) : '',
  });
}

module.exports = { controlesAduccion, TITULO_MEMORIA, memoriaAduccionHtml };
