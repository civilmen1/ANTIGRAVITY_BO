const { texto, linea, svgProyeccion } = require('./graficosPoblacion');
const { formatoBO: fmt } = require('./perfilAduccion');
const { hidraulica, alturaBombas } = require('../calc/bombeo');
const { calcularAduccion } = require('../calc/aduccion');
const { calcularSumidero } = require('../calc/sumideros');
const { intensidadIDF } = require('../calc/pluvial');
const { rango, limiteLlenado } = require('./mapasAgua');

const tinta = '#183748';
const tramas = ['', '7 3', '2 3', '8 3 2 3'];
const rotulo = (x, y, t, ancla = 'middle') => texto(x, y, t, { ancla, tamano: 12 });
const trazo = (p, i) => '<polyline fill="none" stroke="' + (i ? tinta : '#087BA2') +
  '" stroke-width="2" stroke-dasharray="' + tramas[i % 4] + '" points="' + p.map(q => q.join(',')).join(' ') + '"/>';

// Una escala por figura. Reservar una fila de leyenda por serie mantiene los
// máximos fuera del área de trazado incluso cuando las curvas se cruzan.
function grafica(ejeX, ejeY, xs, series, dec = 2, etiquetas) {
  const valores = series.flatMap(s => s.valores).filter(Number.isFinite);
  const min = Math.min(...valores, ...(etiquetas ? [0] : [])), max = Math.max(...valores);
  const a = xs[0], b = xs.at(-1);
  const x = u => etiquetas ? 85 + 440 * u / etiquetas.length : 85 + 440 * (u - a) / (b - a || 1);
  const y = v => 182 - 144 * (v - min) / (max - min || 1);
  const partes = [rotulo(12, 17, ejeY, 'start'), rotulo(305, 222, ejeX), linea(85, 38, 85, 182, tinta)];
  for (let i = 0; i <= 4; i++) {
    const v = min + (max - min) * i / 4;
    if (i === 0 || max !== min) partes.push(linea(85, y(v), 525, y(v)), rotulo(78, y(v) + 4, fmt(v, dec), 'end'));
    if (!etiquetas) {
      const u = a + (b - a) * i / 4;
      if (i === 0 || a !== b) partes.push(rotulo(x(u), 200, fmt(u)));
    }
  }
  if (etiquetas) etiquetas.forEach((t, i) => partes.push(rotulo(x(xs[i]), 200, t)));
  series.forEach(({ nombre, valores, limite, punto }, i) => {
    const mayor = Math.max(...valores.filter(Number.isFinite));
    if (!Number.isFinite(mayor)) return;
    const fila = 244 + 18 * i;
    const constante = limite && valores.every(v => v === mayor);
    if (punto) {
      partes.push('<circle cx="103" cy="' + (fila - 4) + '" r="5" fill="#B85413"/>',
        rotulo(130, fila, nombre + ' · ' + fmt(mayor, dec) + ' m', 'start'));
      const j = valores.findIndex(Number.isFinite);
      partes.push('<circle cx="' + x(xs[j]) + '" cy="' + y(valores[j]) + '" r="5" stroke="white" fill="#B85413"/>');
      return;
    }
    partes.push(trazo([[85, fila - 4], [121, fila - 4]], i),
      rotulo(130, fila, nombre + (constante ? ' ' : ' · Máx. ') + fmt(mayor, dec), 'start'));
    let puntos = [];
    const cerrar = () => {
      if (puntos.length) partes.push(trazo(puntos, i));
      puntos = [];
    };
    valores.forEach((v, j) => {
      if (!Number.isFinite(v)) return cerrar();
      const u = x(xs[j]);
      if (etiquetas) {
        const w = 210 / xs.length;
        if (limite) partes.push(trazo([[u - w, y(v)], [u + w, y(v)]], i));
        else partes.push(linea(u, y(0), u, y(v), tinta));
      } else puntos.push([u, y(v)]);
      if (!limite) partes.push('<circle cx="' + u + '" cy="' + y(v) + '" r="' + (v === mayor ? 3.5 : 1.6) + '" fill="' + tinta + '"/>');
    });
    cerrar();
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 570 ' + (240 + 18 * series.length) + '">' + partes.join('') + '</svg>';
}

function perfilRed(r) {
  const origen = r.nudos.find(n => n.reservorio);
  const destino = r.nudos.filter(n => !n.reservorio).sort((a, b) => a.presion - b.presion)[0];
  if (!origen || !destino) return '';
  const cola = [origen], previos = new Map([[origen.id, null]]);
  const nodos = new Map(r.nudos.map(n => [n.id, n]));
  for (const n of cola) {
    if (n === destino) break;
    for (const t of r.tramos) {
      const otro = t.a === n.id ? t.b : t.b === n.id ? t.a : null;
      if (otro == null || previos.has(otro)) continue;
      previos.set(otro, { n, L: t.L });
      cola.push(nodos.get(otro));
    }
  }
  const camino = [destino], xs = [0];
  for (let p = previos.get(destino.id); p; p = previos.get(p.n.id)) {
    camino.unshift(p.n);
    xs.unshift(xs[0] - p.L);
  }
  return grafica('Distancia a ' + destino.id + ' desde ' + origen.id + ' (m)', 'Cota (m)', xs.map(u => u - xs[0]),
    [{ nombre: 'Terreno', valores: camino.map(n => n.cota) }, { nombre: 'Piezométrica', valores: camino.map(n => n.piezo) }]);
}

function graficasAgua(tipo, r) {
  const figuras = [];
  const agregar = (titulo, xml, nota) => figuras.push({ titulo, xml, nota });
  function comparar(filas, eje, titulo, unidad, valor, limites = [], dec = 2) {
    for (let i = 0; i < filas.length; i += 6) {
      const grupo = filas.slice(i, i + 6);
      const ids = grupo.map(t => String(t.id));
      const largos = ids.some(id => id.length > 10);
      const series = [{ nombre: titulo, valores: grupo.map(valor) }, ...limites.map(([nombre, f]) =>
        ({ nombre, limite: true, valores: grupo.map(f) }))];
      agregar(titulo, grafica(eje, titulo + ' (' + unidad + ')', grupo.map((_, j) => j + .5),
        series, dec, largos ? ids.map((_, j) => j + 1) : ids),
      (largos ? ids.map((id, j) => (j + 1) + ' · ' + id).join(', ') + '. ' : '') +
        (limites.length ? 'Con los datos de diseño, compare cada punto con los límites trazados.' :
          'Para el caudal de diseño, el punto más alto identifica el mayor aporte.'));
    }
  }
  if (tipo === 'red') {
    const nudos = r.nudos.filter(n => !n.reservorio);
    comparar(nudos, 'Nudo', 'Presión dinámica', 'm.c.a.', n => n.presion, [['Mínima', () => r.presionMin]], 1);
    comparar(nudos, 'Nudo', 'Presión estática', 'm.c.a.', n => n.estatica, [['Máxima', () => 70]], 1);
    comparar(r.tramos, 'Tramo', 'Velocidad', 'm/s', t => t.v, [['Mínima', () => .3], ['Máxima', () => 2]]);
  }
  if (tipo === 'sanitario' || tipo === 'pluvial') {
    comparar(r.tramos, 'Tramo', 'Tensión tractiva', 'Pa', t => t.tau, [['Mínima', t => t.tauMin ?? 1.5]], 3);
    comparar(r.tramos, 'Tramo', 'Velocidad', 'm/s', t => t.v, [['Máxima', () => 5]]);
    comparar(r.tramos, 'Tramo', 'Llenado', 'y/D', t => t.yD, [['Máximo', t => limiteLlenado(t, r)]], 3);
    if (tipo === 'pluvial') {
      const d = r.entrada, tiempos = Array.from({ length: 56 }, (_, i) => i + 5);
      const curva = intensidadIDF({ ...d, t: 10 }).curva;
      agregar('Familia de curvas IDF', grafica('Duración (min)', 'Intensidad (mm/h)', tiempos,
        [.5, 1, 2].map(k => ({ nombre: 'Retorno ' + fmt(k * d.f) + ' años',
          valores: tiempos.map(t => intensidadIDF({ ...d, f: k * d.f, t }).i) }))),
      'Con la misma estación y factor climático, compare intensidades a igual duración. ' + (curva.rango ?? ''));
    }
  }
  if (tipo === 'tanque') comparar([{ id: 'Regulación', v: r.Vr }, { id: 'Incendio', v: r.Vi },
    { id: 'Reserva', v: r.Vre }], 'Componente', 'Volumen', 'm³', t => t.v, [], 3);
  if (tipo === 'bombeo') {
    const { curva, cotaLlegada, residual, L } = r.entrada;
    const inicio = curva ? curva[0][0] * r.enMarcha : 0;
    const fin = curva ? curva[2][0] * r.enMarcha : 1.3 * r.Qb;
    const xs = [...new Set([r.Qb, inicio, fin, r.Qop, ...(curva ? curva.map(([q]) => q * r.enMarcha) : []), ...Array.from({ length: 41 }, (_, j) =>
      Math.max(fin, r.Qb) * j / 40)])].filter(Number.isFinite).sort((a,b) => a-b);
    const series = [{ nombre: 'Sistema', valores: xs.map(q => hidraulica(r, q).Hb) }];
    if (curva) series.push({ nombre: 'Bombas en marcha', valores: xs.map(q =>
      q < inicio || q > fin ? null : alturaBombas(r, q)) });
    if (r.Qop != null) series.push({ nombre: 'Operación · ' + fmt(r.Qop) + ' L/s', punto: true,
      valores: xs.map(q => q === r.Qop ? r.Hop : null) });
    agregar('Curvas de operación', grafica('Caudal total (L/s)', 'Altura (m)', xs, series),
      'Con la instalación fija, el cruce determina el caudal de operación. ' + (!curva ? 'Falta la curva del fabricante.'
        : r.Qop == null ? 'Sin cruce dentro del catálogo.' : 'Compare con Qb = ' + fmt(r.Qb) + ' L/s.'));
    agregar('Piezométrica y envolvente de parada', grafica('Distancia desde la bomba (m)', 'Cota (m)', [0, L], [
      { nombre: 'Régimen', valores: [cotaLlegada + residual + r.perdidaI, cotaLlegada + residual] },
      { nombre: 'Máxima', valores: [cotaLlegada + r.dH, cotaLlegada] },
      { nombre: 'Mínima', valores: [cotaLlegada - r.dH, cotaLlegada] },
    ]), 'Con Qb de diseño, lea los extremos sin protección a la salida. Unión esquemática a la llegada de nivel fijo. Verifique el perfil por separado.');
  }
  if (tipo === 'aduccion') {
    const xs = rango(r.entrada.Q);
    agregar('Curva del sistema', grafica('Caudal (L/s)', 'Pérdida (m)', xs, [{ nombre: 'Pérdida total',
      valores: xs.map(Q => {
        const s = calcularAduccion({ ...r.entrada, D: r.D, Q });
        return s.tramos.length ? s.tramos.reduce((suma, t) => suma + t.hf, 0) : null;
      }) }]), 'Con trazado, diámetros y material fijos, lea la pérdida total para cada caudal.');
  }
  if (tipo === 'sumidero') {
    const xs = rango(r.entrada.I * 1000, 0);
    agregar('Captación según pendiente', grafica('Pendiente (‰)', 'Caudal (L/s)', xs, [{ nombre: 'Captación',
      valores: xs.map(s => {
        const v = calcularSumidero({ ...r.entrada, I: s / 1000 });
        return v.ok ? v.captacion * 1000 : null;
      }) }]), 'Con tirante y sección fijos, lea el caudal admisible en cada pendiente.');
  }
  if (tipo === 'camarasPurga' && r.vaciado) {
    const { tabla } = r.vaciado, tiempos = tabla.map(p => p.tiempo);
    agregar('Descarga durante el vaciado', grafica('Tiempo (s)', 'Descarga (L/s)', tiempos,
      [{ nombre: 'Caudal', valores: tabla.map(p => 1000 * p.Q) }], 3), 'Con la válvula adoptada, siga la descarga hasta el final del vaciado.');
    agregar('Nivel durante el vaciado', grafica('Tiempo (s)', 'Nivel (m)', tiempos,
      tabla[0].z.map((_, i) => ({ nombre: 'Ramal ' + (i + 1), valores: tabla.map(p => p.z[i]) }))),
    'Con la misma válvula, compare los niveles de los ramales a igual tiempo.');
  }
  if (tipo === 'poblacion') agregar('Proyección por método', svgProyeccion(r),
    'Con la misma población inicial, compare las proyecciones al final del horizonte.');
  return figuras;
}

module.exports = { graficasAgua, perfilRed };
