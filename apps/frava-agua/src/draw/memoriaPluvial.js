const { verificaciones } = require('./desarrolloRed');
const { desarrolloSumidero } = require('./desarrolloSumidero');
const { desarrolloColector } = require('./desarrolloColector');
const { ROTULO, NOTA_CLIMA, CLIMA, RETORNOS, intensidadIDF } = require('../calc/pluvial');
const { FUENTE } = require('../calc/sumideros');
const { PROYECTO_PLUVIAL } = require('./esquemasPluvial');
const { formatoBO: fmt } = require('./perfilAduccion');
const { esc, documentoAgua, nombreDato, control, deDetalle, codigoDocumento, CSS_CUADRO_1, tabla, seccionEntrada, tablaTrazabilidad } = require('./documentoAgua');

const TITULO_PLUVIAL = 'Memoria · Drenaje pluvial';
const TITULO_SUMIDERO = 'Memoria · Cunetas y sumideros';
const CITAS = {
  racional: 'NB 688:2007, 4.4.3, Tablas 4.1 y 4.3.',
  idf: 'NB 688:2007, 4.4.5; Reglamento de Drenaje, Anexo E.',
  retorno: 'NB 688:2007, Tabla 4.2; Reglamento de Drenaje, Tabla 3.8.',
  concentracion: 'NB 688:2007, 4.4.9, Tablas 4.6–4.7; Reglamento de Drenaje, 3.8.8 b) (Kirpich).',
  hidraulica: 'NB 688:2007, 4.5–4.6; Reglamento de Drenaje 2010, Tablas 4.4–4.6.',
};
const traza = (filas) => tablaTrazabilidad(filas.map(([dato, valor, unidad, fuente]) => ({ dato, valor, unidad, fuente })));

function documento(titulo, tipo, datos, meta, contenido, r, adicionales, controlesPluviales) {
  const codigo = codigoDocumento(tipo, datos);
  const pluvial = tipo === 'DP';
  const controles = controlesPluviales ?? [['Cuneta', r.distanciaCuneta], ['Captación', r.distanciaCaptacion], ['Tabla 3', r.distanciaTabla, true],
    ['Ancho de calle', r.distanciaCalle, true]].filter(([, v]) => Number.isFinite(v)).map(([nombre, v, detalle]) => {
    const fila = control(nombre + ' · ' + FUENTE, r.espaciamiento, v, 'm', r.espaciamiento <= v);
    return detalle ? deDetalle(fila) : fila;
  });
  return documentoAgua({ diseno: [pluvial ? 'pluvial' : 'sumidero', r], titulo, subtitulo: ROTULO, codigo, meta, proyecto: PROYECTO_PLUVIAL,
    avisos: [...r.errores, ...r.avisos],
    css: pluvial ? CSS_CUADRO_1 : '', secciones: contenido, adicionales, controles,
    resumen: pluvial ? [['Caudal máximo de diseño', fmt(Math.max(...r.tramos.map(t => t.Q)), 3), 'L/s'],
      ['Diámetro máximo', fmt(Math.max(...r.tramos.map(t => t.D)) * 1000, 0), 'mm']]
      : [['Espaciamiento', fmt(r.espaciamiento), 'm'], ['Captación admisible', fmt(r.captacion * 1000), 'L/s'], ['Velocidad', fmt(r.v), 'm/s']],
  });
}

function memoriaPluvialHtml(r, meta = {}, entrada) {
  const d = r.entrada;
  const referencia = CLIMA.find(([id, factor]) => id === d.clima && factor === d.factorClimatico);
  const fuenteClima = referencia ? `Referencia internacional (no boliviana), confianza: fragmento · ${referencia[2]}.`
    : d.factorClimatico === 1 ? 'Intensidad base.' : d.referenciaClima || 'Factor propio adoptado para el proyecto.';
  const curva = r.tramos.length ? intensidadIDF({ ...d, t: r.tramos[0].tc }).curva : null;
  const porId = new Map(r.camaras.map((c) => [c.id, c]));
  const tramos = tabla(['De', 'A', 'Tramo', 'A propia (ha)', 'A acum. (ha)', 'Te (min)', 'Tt (min)',
    'I (mm/h)', 'C', 'Qmáx (L/s)', 'Terreno inicial (m)', 'Terreno final (m)', 'Solera inicial (m)',
    'Solera final (m)', 'Altura cámara inicial (m)', 'Altura cámara final (m)', 'Caída (m)', 'L (m)',
    'S (‰)', 'D (mm)', 'Qll (L/s)', 'Vll (m/s)', 'Qp/Qll', 'Vp (m/s)', 'h/D', 'τ (Pa)'],
  r.tramos.map((t) => {
    const terrenoA = porId.get(t.a)?.terreno, final = porId.get(t.b);
    const terrenoB = final?.terreno;
    const caida = final?.caidas.find(({ tramo }) => tramo === t.id)?.caida;
    return [t.a, t.b, t.id, fmt(t.area_ha, 3), fmt(t.A, 3), fmt(t.te), fmt(t.tt), fmt(t.i),
      fmt(t.AC / t.A, 3), ...[t.Q, terrenoA, terrenoB, t.fondoA, t.fondoB,
        terrenoA - t.fondoA, terrenoB - t.fondoB, caida].map((v) => fmt(v, 3)),
      fmt(t.L), fmt(t.S * 1000, 3), fmt(t.D * 1000, 0), fmt(t.Qll, 3), fmt(t.Vll),
      fmt(t.Q / t.Qll, 3), fmt(t.v), fmt(t.yD, 3), fmt(t.tau, 3)];
  }));
  const camaras = tabla(['Cámara', 'Terreno (m)', 'Fondo (m)', 'Profundidad (m)', 't꜀ (min)', 'Caída máxima (m)'],
    r.camaras.map((c) => [c.id, fmt(c.terreno, 3), fmt(c.fondo, 3), fmt(c.profundidad, 3), fmt(c.tc), fmt(c.caida, 3)]));
  const te = { FAA: '0,707·(1,1 − C)·L^½/S^⅓', Kerby: '1,44·(L·m/S^½)^0,467',
    SCS: 'L/(60·a·S^½)', Kirpich: '3,989·L^0,77·S^−0,385 (L en km; ×0,60 si urbano)' }[d.escurrimiento.metodo];
  const { controles, incumplen } = verificaciones(r.tramos, t => [
    control(t.id + ' · Velocidad · ' + CITAS.hidraulica, t.v, 5, 'm/s', t.v <= 5),
    control(t.id + ' · Tensión tractiva · ' + CITAS.hidraulica, t.tau, 1.5, 'Pa', t.tau >= 1.5, true),
  ]);
  return documento(TITULO_PLUVIAL, 'DP', r.tramos, meta, `
    ${seccionEntrada(entrada)}
    <h2>Método y ecuaciones</h2><h3>Escorrentía e intensidad</h3>
    <p>C ponderado = Σ(A·C)/ΣA. Q = Σ(A·C)·I·factor de área/360, en m³/s, con área en ha e intensidad en mm/h.
    I base = c·Tr^m/t^n. I de cálculo = I base × factor climático.</p>
    <p>${esc(NOTA_CLIMA)}.</p>
    <h3>Colectores y cámaras</h3>
    <p>t꜀ = tₑ + tₜ para cada camino. tₑ por ${esc(d.escurrimiento.metodo)} = ${esc(te)}. tₜ = L/(60·v).
    En confluencias se adopta el mayor tiempo. Se recalcula la lluvia con el tiempo de llegada y se itera con la velocidad hasta ±10 %. Q sanitario se suma si supera el 5 % de Q pluvial.</p>
    <p>Manning Q = A·RH^(2/3)·S^½/n; τ = ρ·g·RH·S. Pendiente mínima 1,1964/D en ‰ con Qp/Qll = 0,10.
    Verificaciones de τ ≥ 1,5 Pa, v ≤ 5 m/s, recubrimiento ≥ 1,00 m, profundidad ≤ 6,00 m y caída ≤ 2,50 m.</p>
    ${desarrolloColector(r, curva, incumplen)}
    <h2>Resultados · Cuadro 1 · Cálculo hidráulico</h2><div class="cuadro-1">${tramos}</div>
    <h2>Cámaras</h2>${camaras}
    <h2>Período de retorno</h2>${tabla(['Tipo', 'Mínimo (años)', 'Aceptable (años)', 'Recomendado (años)'], RETORNOS.map(([nombre, ...valores]) => [nombre.replace('1.000 ha', '1000 ha'), ...valores]))}
    `, r, traza([
      ['Método racional', 'Q = C·I·A·factor de área/360', 'm³/s', CITAS.racional],
      ['Estación IDF', curva?.nombre ?? 'Ecuación propia', '', curva?.rango ? `${CITAS.idf} ${curva.rango}.` : CITAS.idf],
      ...(curva ? [['Coeficientes c / m / n', [curva.c, curva.m, curva.n].map((p) => fmt(p, 5)).join(' / '), '', CITAS.idf]] : []),
      ['Mayoración climática', fmt(d.factorClimatico), '', fuenteClima],
      ['Tr', fmt(d.f), 'años', CITAS.retorno],
      ['Tiempo de entrada', d.escurrimiento.metodo, 'min', CITAS.concentracion],
      ['Colectores', 'Manning', '', CITAS.hidraulica],
      ...(d.superficie ? [['Superficie y C', `${d.superficie.nombre} · ${fmt(d.superficie.min)}–${fmt(d.superficie.max)}`,
        '', d.superficie.fuente]] : []),
      ...(d.justificacion150 ? [['Diámetro inicial de 150 mm', d.justificacion150, '', CITAS.hidraulica]] : []),
    ]), controles);
}

function memoriaSumideroHtml(r, meta = {}) {
  const d = r.entrada;
  return documento(TITULO_SUMIDERO, 'SP', d, meta, `
    <h2>Datos de entrada</h2><h3>Datos generales</h3>
    ${tabla(['Dato', 'Valor', 'Unidad', 'Origen'], [
      ['Tirante', fmt(d.y, 3), 'm', 'Ingresado'], ['Pendiente longitudinal', fmt(d.I * 100), '%', 'Ingresado'],
      ...(d.z == null ? [['Pendiente transversal', fmt(d.transversal, 4), 'm/m', 'Ingresado']] : [['Talud z', fmt(d.z), '', 'Ingresado']]),
      ...(r.regimenVentana ? [
        ['Longitud de ventana', fmt(d.ventana, 3), 'm', 'Ingresado'],
        ['Altura de ventana', fmt(d.alturaVentana, 3), 'm', 'Ingresado'],
        ['Depresión', fmt(d.depresion, 3), 'm', 'Ingresado'],
        ['Ancho de rebaje', fmt(d.rebaje, 3), 'm', 'Ingresado'],
      ] : []),
      ...(r.regimenReja ? [
        ['Longitud de reja', fmt(d.longitudReja, 3), 'm', 'Ingresado'],
        ['Ancho de reja', fmt(d.anchoReja, 3), 'm', 'Ingresado'],
        ['Área libre', fmt(d.areaLibre, 3), 'm²', 'Ingresado'],
        ['Barras transversales', d.transversalBarras ? 'Sí' : 'No', '', 'Ingresado'],
      ] : []),
      ['Intensidad', fmt(d.i), 'mm/h', 'Ingresado'], ['Ancho tributario', fmt(d.anchoTributario), 'm', 'Ingresado'],
      ['Coeficiente de escorrentía', d.C, '', 'Ingresado'], ['Ancho de calle', d.calle, 'm', 'Ingresado'],
    ])}
    <h2>Método y ecuaciones</h2><h3>Cuneta y captación</h3>
    <p>Izzard Q₀ = 0,375·I^½·(z/n)·y^(8/3). z = 1/pendiente transversal. Q adm = F·Q₀.
    La capacidad del sumidero se divide por el coeficiente de seguridad de la Tabla 4.</p>
    <p>En punto bajo, la carga h incluye la depresión. Para la ventana de altura hv se usa Q/L = 1,703·h^1,5 como vertedero o Q/L = 3,101·hv·√(h − hv/2) como orificio.
    Reja por vertedero Q/P = 1,655·y^1,5 u orificio Q/A = 2,91·√y.
    En pendiente, Hsiung–Li usa el tirante h en el rebaje. Q/L = (K + 0,45/1,12^M)·√(g·h³).</p>
    ${desarrolloSumidero(r)}
    <h2>Resultados</h2>
    ${tabla(['Magnitud', 'Resultado', 'Unidad'], [
      ['Tipo de sumidero', nombreDato(r.tipo), ''], ['Régimen de ventana', r.regimenVentana ?? '—', ''],
      ['Régimen de reja', r.regimenReja ?? '—', ''], ['Tirante', fmt(d.y, 3), 'm'],
      ['Velocidad', fmt(r.v), 'm/s'], ['Q₀', fmt(r.Qo * 1000), 'l/s'], ['Q adm cuneta', fmt(r.Qadm * 1000), 'l/s'],
      ['Factor de seguridad', fmt(r.seguridad), ''], ['Captación admisible', fmt(r.captacion * 1000), 'l/s'],
    ])}
    <h2>Espaciamiento y conexión</h2>
    <p>q = C·i·ancho tributario/3.600.000 en m³/(s·m). La distancia adoptada es el menor valor entre Q adm/q,
    la capacidad de captación, la Tabla 3 y el límite de 50 m para vías de más de 20 m.</p>
    ${tabla(['Criterio', 'Distancia (m)'], [
      ['Capacidad de cuneta', fmt(r.distanciaCuneta)], ['Capacidad de captación', fmt(r.distanciaCaptacion)],
      ['Tabla 3', fmt(r.distanciaTabla)], ['Ancho de calle', Number.isFinite(r.distanciaCalle) ? fmt(r.distanciaCalle) : '—'],
      ['Adoptada', fmt(r.espaciamiento)],
    ])}
    `, r, traza([
      ['Manning', fmt(d.n, 3), '', FUENTE], ['Reducción de cuneta F', fmt(d.F), '', FUENTE],
      ['Pendiente longitudinal', fmt(d.I * 100), '%', FUENTE],
      ['Intensidad de diseño', fmt(d.i), 'mm/h', 'Valor adoptado en el proyecto.'],
      ['Ancho tributario', fmt(d.anchoTributario), 'm', 'Geometría de la calle.'],
      ['Conexión', `Ø ${fmt(d.D * 1000, 0)} mm · ${fmt(d.Sconexion * 100)} % · ${fmt(d.Lconexion)} m`, '', FUENTE],
    ]));
}

module.exports = { TITULO_PLUVIAL, TITULO_SUMIDERO, CITAS, memoriaPluvialHtml, memoriaSumideroHtml };
