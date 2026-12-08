const { ROTULO, NOTA_CLIMA, CLIMA, RETORNOS, intensidadIDF } = require('../calc/pluvial');
const { FUENTE } = require('../calc/sumideros');
const { PROYECTO_PLUVIAL } = require('./esquemasPluvial');
const { formatoBO: fmt } = require('./perfilAduccion');
const { CSS_BASE, esc, codigoDocumento, cabecera, numerarSecciones, observaciones,
  tablaTrazabilidad, cuadroFirmas, pie } = require('./documentoAgua');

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

function tabla(encabezados, filas) {
  return `<table><thead><tr>${encabezados.map((v) => `<th scope="col">${esc(v)}</th>`).join('')}</tr></thead>
    <tbody>${filas.map((fila) => `<tr>${fila.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function documento(titulo, tipo, datos, meta, contenido, r) {
  const codigo = codigoDocumento(tipo, datos);
  return numerarSecciones(`<!doctype html><html lang="es-BO"><head><meta charset="utf-8"><title>${titulo}</title>
    <style>${CSS_BASE} th,td{font-size:9px}</style></head><body>
    ${cabecera({ titulo, subtitulo: ROTULO, codigo, meta, proyecto: PROYECTO_PLUVIAL })}
    ${contenido}${observaciones([...r.errores, ...r.avisos])}
    ${cuadroFirmas(meta)}${pie(codigo, meta)}</body></html>`);
}

function memoriaPluvialHtml(r, meta = {}) {
  const d = r.entrada;
  const referencia = CLIMA.find(([id, factor]) => id === d.clima && factor === d.factorClimatico);
  const fuenteClima = referencia ? `Referencia internacional (no boliviana), confianza: fragmento · ${referencia[2]}.`
    : d.factorClimatico === 1 ? 'Intensidad base.' : d.referenciaClima || 'Factor propio adoptado para el proyecto.';
  const curva = r.tramos.length ? intensidadIDF({ ...d, t: r.tramos[0].tc }).curva : null;
  const aportes = tabla(['Tramo', 'Área directa (ha)', 'C directo', 'ΣA (ha)', 'ΣA·C (ha)', 'Reducción',
    'tₑ (min)', 't꜀ inicial (min)', 'tₜ (min)', 't꜀ diseño (min)', 'i base (mm/h)', 'i de cálculo (mm/h)', 'Q pluvial (m³/s)', 'Q sanitario (l/s)'],
  r.tramos.map((t) => [t.id, fmt(t.area_ha, 3), fmt(t.C, 3), fmt(t.A, 3), fmt(t.AC, 3), fmt(t.reduccion),
    fmt(t.te), fmt(t.tcEntrada), fmt(t.tt), fmt(t.tc), fmt(t.iBase), fmt(t.i), fmt(t.Qpluvial, 4), fmt(t.Qsanitario)]));
  const tramos = tabla(['Tramo', 'Ø (mm)', 'S (‰)', 'n', 'Q diseño (l/s)', 'v (m/s)', 'y/D', 'τ (Pa)',
    'Fondo inicial (m)', 'Fondo final (m)'], r.tramos.map((t) =>
    [t.id, fmt(t.D * 1000, 0), fmt(t.S * 1000, 3), fmt(t.n, 3), fmt(t.Q), fmt(t.v), fmt(t.yD, 3),
      fmt(t.tau, 3), fmt(t.fondoA, 3), fmt(t.fondoB, 3)]));
  const camaras = tabla(['Cámara', 'Terreno (m)', 'Fondo (m)', 'Profundidad (m)', 't꜀ (min)', 'Caída máxima (m)'],
    r.camaras.map((c) => [c.id, fmt(c.terreno, 3), fmt(c.fondo, 3), fmt(c.profundidad, 3), fmt(c.tc), fmt(c.caida, 3)]));
  const te = { FAA: '0,707·(1,1 − C)·L^½/S^⅓', Kerby: '1,44·(L·m/S^½)^0,467',
    SCS: 'L/(60·a·S^½)', Kirpich: '3,989·L^0,77·S^−0,385 (L en km; ×0,60 si urbano)' }[d.escurrimiento.metodo];
  return documento(TITULO_PLUVIAL, 'DP', r.tramos, meta, `
    <h2>Escorrentía e intensidad</h2>
    <p>C ponderado = Σ(A·C)/ΣA. Q = Σ(A·C)·I/360, en m³/s, con área en ha e intensidad en mm/h.
    I base = c·Tr^m/t^n. I de cálculo = I base × factor climático.</p>
    <p>${esc(NOTA_CLIMA)}.</p>${aportes}
    <h2>Colectores y cámaras</h2>
    <p>t꜀ = tₑ + tₜ para cada camino. tₑ por ${esc(d.escurrimiento.metodo)} = ${esc(te)}. tₜ = L/(60·v).
    En confluencias se adopta el mayor tiempo. Se recalcula la lluvia con el tiempo de llegada y se itera con la velocidad hasta ±10 %. Q sanitario se suma si supera el 5 % de Q pluvial.</p>
    <p>Manning Q = A·RH^(2/3)·S^½/n; τ = ρ·g·RH·S. Pendiente mínima 1,1964/D en ‰ con Qp/Qll = 0,10.
    Verificaciones de τ ≥ 1,5 Pa, v ≤ 5 m/s, recubrimiento ≥ 1,00 m, profundidad ≤ 6,00 m y caída ≤ 2,50 m.</p>
    ${tramos}${camaras}
    <h2>Período de retorno</h2>${tabla(['Tipo', 'Mínimo (años)', 'Aceptable (años)', 'Recomendado (años)'], RETORNOS)}
    ${traza([
      ['Método racional', 'Q = C·I·A/360', 'm³/s', CITAS.racional],
      ['Estación IDF', curva?.nombre ?? 'Ecuación propia', '', curva?.rango ? `${CITAS.idf} ${curva.rango}.` : CITAS.idf],
      ...(curva ? [['Coeficientes c / m / n', [curva.c, curva.m, curva.n].map((p) => fmt(p, 5)).join(' / '), '', CITAS.idf]] : []),
      ['Mayoración climática', fmt(d.factorClimatico), '', fuenteClima],
      ['Tr', fmt(d.f), 'años', CITAS.retorno],
      ['Tiempo de entrada', d.escurrimiento.metodo, 'min', CITAS.concentracion],
      ['Colectores', 'Manning', '', CITAS.hidraulica],
      ...(d.superficie ? [['Superficie y C', `${d.superficie.nombre} · ${fmt(d.superficie.min)}–${fmt(d.superficie.max)}`,
        '', d.superficie.fuente]] : []),
      ...(d.justificacion150 ? [['Diámetro inicial de 150 mm', d.justificacion150, '', CITAS.hidraulica]] : []),
    ])}`, r);
}

function memoriaSumideroHtml(r, meta = {}) {
  const d = r.entrada;
  return documento(TITULO_SUMIDERO, 'SP', d, meta, `
    <h2>Cuneta y captación</h2>
    <p>Izzard Q₀ = 0,375·I^½·(z/n)·y^(8/3). z = 1/pendiente transversal. Q adm = F·Q₀.
    La capacidad del sumidero se divide por el coeficiente de seguridad de la Tabla 4.</p>
    <p>En punto bajo, ventana por vertedero Q/L = 1,703·y^1,5 u orificio Q/L = 3,101·h·√(y − h/2).
    Reja por vertedero Q/P = 1,655·y^1,5 u orificio Q/A = 2,91·√y.
    En pendiente, ventana Hsiung–Li Q/L = (K + 0,45/1,12^M)·√(g·y³).</p>
    ${tabla(['Magnitud', 'Resultado', 'Unidad'], [
      ['Tipo de sumidero', r.tipo, ''], ['Régimen de ventana', r.regimenVentana ?? '—', ''],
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
    ${traza([
      ['Manning', fmt(d.n, 3), '', FUENTE], ['Reducción de cuneta F', fmt(d.F), '', FUENTE],
      ['Pendiente longitudinal', fmt(d.I * 100), '%', FUENTE],
      ['Intensidad de diseño', fmt(d.i), 'mm/h', 'Valor adoptado en el proyecto.'],
      ['Ancho tributario', fmt(d.anchoTributario), 'm', 'Geometría de la calle.'],
      ['Conexión', `Ø ${fmt(d.D * 1000, 0)} mm · ${fmt(d.Sconexion * 100)} % · ${fmt(d.Lconexion)} m`, '', FUENTE],
    ])}`, r);
}

module.exports = { TITULO_PLUVIAL, TITULO_SUMIDERO, memoriaPluvialHtml, memoriaSumideroHtml };
