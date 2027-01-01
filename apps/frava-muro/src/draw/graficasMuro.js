const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { accionesPantalla } = require('../calc/armado');
const { prepararVoladizo, empujeEfectivo } = require('../calc/voladizo');
const { mapaIsovalores } = require('../../../frava-canal/src/draw/isovalores');
const { esc } = require('../../../frava-canal/src/draw/controlDocumento');
const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
const { cortante } = require('../../../frava-zapata/src/calc/armado');
const { detalleDovelas } = require('../calc/talud');
const { incrementoSismico } = require('../calc/empujes');
const { documentoMuro } = require('./documentoMuro');
const { cargasMuro } = require('./desarrolloMuro');
const { mapasMuro } = require('./mapasMuro');
const { vistaMuro, fraccionContacto } = require('./planosMuro');

const figura = (titulo, svg, nota) => `<figure style="display:inline-block;width:100%;break-inside:avoid"><h3>${esc(titulo)}</h3>${svg}<figcaption style="break-after:auto">${esc(nota)}</figcaption></figure>`;
const estilos = [['#112F45', 'none'], ['#A8571B', '7 4'], ['#42667B', '2 3'], ['#077CA8', '8 2 2 2']];
const texto = (x, y, t, ancla = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${ancla}" font-size="12" fill="#132938">${esc(t)}</text>`;
const linea = (puntos, color, trazo = 'none', ancho = 1) =>
  `<polyline points="${puntos.join(' ')}" fill="none" stroke="${color}" stroke-width="${ancho}" stroke-dasharray="${trazo}"/>`;

// Las leyendas ocupan filas independientes para distinguir incluso máximos coincidentes.
function grafica(titulo, nota, eje, unidad, series, categorias, dec = 1) {
  const puntos = series.flatMap(s => s.datos);
  const xs = puntos.map(p => p[0]), ys = puntos.map(p => p[1]);
  const a = Math.min(...xs), b = Math.max(...xs);
  const min = Math.min(0, ...ys), max = Math.max(0, ...ys);
  const paso = 422 / (b - a + (categorias ? 1 : 0));
  const X = x => 76 + (x - a + (categorias ? .5 : 0)) * paso;
  const Y = y => 186 - 154 * (y - min) / (max - min || 1);
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="540" viewBox="0 0 540 ${249 + series.length * 18}">`;
  svg += texto(76, 16, unidad, 'start') + texto(287, 226, eje);
  for (let i = 0; i <= 4; i++) {
    const y = min + (max - min) * i / 4;
    svg += texto(68, Y(y) + 4, numeroVisible(y, dec), 'end') + linea([[76, Y(y)], [498, Y(y)]], '#BBC8CD');
  }
  svg += linea([[76, 32], [76, 186]], '#112F45') + linea([[76, Y(0)], [498, Y(0)]], '#112F45');
  if (categorias) {
    const salto = Math.max(1, Math.ceil(categorias.length / 10));
    categorias.forEach((t, i) => { if (!(i % salto)) svg += texto(X(i), 204, t); });
  } else {
    for (let i = 0; i <= 4; i++) {
      const x = a + (b - a) * i / 4;
      svg += texto(X(x), 204, x.toFixed(2));
    }
  }
  series.forEach(({ nombre, datos }, j) => {
    const [color, trazo] = estilos[j];
    const y = 244 + j * 18;
    if (categorias) {
      const w = paso * .36;
      const barra = (x, y, ancho, alto) => `<rect x="${x}" y="${y}" width="${ancho}" height="${alto}" fill="${j ? '#CED8DE' : color}" stroke="#112F45" stroke-width=".5"/>`;
      for (const [i, v] of datos) svg += barra(X(i) + (j - 1) * w, Math.min(Y(0), Y(v)), w, Math.abs(Y(0) - Y(v)));
      svg += barra(76, y - 9, 24, 9);
    } else {
      svg += linea(datos.map(([x, v]) => [X(x), Y(v)]), color, trazo, 2);
      svg += linea([[76, y - 4], [100, y - 4]], color, trazo, 2);
    }
    const pico = datos.reduce((p, q) => q[1] > p[1] ? q : p);
    svg += texto(110, y, nombre + ' · máx. ' + numeroVisible(pico[1], dec) +
      (categorias ? ' (' + categorias[pico[0]] + ')' : ''), 'start');
  });
  return figura(titulo, svg + '</svg>', nota);
}

const muestras = (h, f) => Array.from({ length: 25 }, (_, i) => {
  const x = h * i / 24;
  return [x, f(x)];
});

function muros(d, r) {
  const { v } = cargasMuro([], d, r, 'Acciones');
  const { He, B, Eg, Eq } = v;
  const series = [
    { nombre: r.agua ? 'Suelo efectivo' : 'Suelo', datos: r.agua ?
      muestras(He, z => empujeEfectivo(d, r.Ka, He, z).Eg) : muestras(He, z => Eg * ((He - z) / He) ** 2) },
    { nombre: 'Sobrecarga', datos: muestras(He, z => Eq * (He - z) / He) },
  ];
  if (r.sismo) series.push({ nombre: 'Incremento sísmico', datos: muestras(He, z =>
    incrementoSismico(d, r.Hv ? d.i ?? 0 : d.delta ?? d.phi, r.beta ?? 90, r.Ka, He - z).dEae) });
  if (r.agua) series.push({ nombre: 'Agua', datos: muestras(He, z => empujeEfectivo(d, r.Ka, He, z).Ew) });
  let html = grafica('Empuje acumulado sobre cada nivel',
    'Suelo y sobrecarga de proyecto constantes. En el talón se lee la resultante de cada componente. El incremento sísmico se aplica en el punto definido en el cálculo.',
    'Altura sobre el talón (m)', 'Empuje (kN/m)', series, null, 2);
  const factores = [], limites = [], nombres = [];
  for (const [e, s] of [[r.estatico, ''], [r.drenado, ''], [r.sismo, 'Sismo']]) {
    if (!e) continue;
    const L = B * fraccionContacto(e.e, B);
    const datos = [[0, e.sigmaMax], [L, e.sigmaMin]];
    if (L < B) datos.push([B, 0]);
    if (e.e < 0) for (const p of datos) p[0] = B - p[0];
    const adm = d['qadm' + s] ?? d.qadm;
    html += grafica('Presión de contacto · ' + (e === r.drenado ? 'Drenado' : s || 'Estática'),
      'Base y cargas fijas. La presión mínima es ' + e.sigmaMin.toFixed(1) + ' kPa. Compare el máximo con la admisible.',
      'Distancia desde la puntera (m)', 'Presión (kPa)', [
        { nombre: 'Contacto', datos }, { nombre: 'qadm', datos: [[0, adm], [B, adm]] },
      ]);
    for (const [nombre, valor, minimo] of [['Vuelco', e.FSv, 'fsVuelco'], ['Desliz.', e.FSd, 'fsDeslizamiento']]) {
      factores.push([nombres.length, valor]);
      limites.push([nombres.length, d[minimo + s]]);
      const etiqueta = r.agua ? (nombre === 'Vuelco' ? 'Vuel.' : 'Desl.') : nombre;
      nombres.push(etiqueta + (e === r.drenado ? ' dren.' : s ? ' sis.' : ' est.'));
    }
  }
  return html + grafica('Seguridad exterior', 'Geometría y acciones de proyecto fijas. Cada barra oscura debe alcanzar la clara.',
    'Verificación y caso de carga', 'Factor de seguridad (–)', [
      { nombre: 'Calculado', datos: factores }, { nombre: 'Mínimo', datos: limites },
    ], nombres, 2);
}

function pantalla(d, r) {
  const h = d.H - d.espesorZapata, p = r.pantalla;
  const { fc = 21, fy = 420 } = d;
  const cargas = prepararVoladizo(d);
  const acciones = muestras(h, y => accionesPantalla(d, cargas, y).casos);
  const util = z => p.d - 1000 * (d.espesorBase - d.espesorCorona) * z / h;
  return [['Mu', 'φMn', 'Momento', 'kN·m/m'], ['Vu', 'φVc', 'Cortante', 'kN/m']].map(([k, resistencia, titulo, unidad]) => {
    const clave = k[0] + 'pantalla';
    const series = [{ nombre: k, datos: acciones.map(([y, casos]) => [y, Math.max(...casos.map(c => c[clave]))]) }];
    if (r.hidraulica) series.push({ nombre: k + ' · con agua', datos: acciones.map(([y, casos]) => [y, casos.at(-1)[clave]]) });
    const capacidad = muestras(h, z => {
      const altura = util(z);
      if (altura <= 0) return null;
      if (k === 'Vu') return cortante(0, 1, altura, fc).phiVc;
      return p.AsProvisto ? momentoNominal({ b: 1000, d: altura, fc, fy }, p.AsProvisto).phiMn : null;
    }).filter(([, v]) => Number.isFinite(v));
    if (capacidad.length) series.push({ nombre: resistencia, datos: capacidad });
    return grafica(titulo + ' de la pantalla', 'Cargas y armado fijos. ' + (capacidad.length ?
      'Compare demanda y resistencia en cada sección con altura útil positiva.' : 'Sin acero provisto no se puede trazar la resistencia.'),
    'Altura sobre la zapata (m)', titulo + ' (' + unidad + ')', series);
  }).join('');
}

function graficasMuro(tipo, caso) {
  const { entrada: d, resultado: r } = caso;
  const talud = tipo === 'talud' || tipo === 'circulo';
  const vistas = talud ? ['perfil', '3d'] : tipo === 'armado' ? ['planta', '3d'] : ['planta', 'perfil', '3d'];
  const esquema = vistas.map(id => figura({ planta: 'Planta', perfil: 'Perfil', '3d': 'Vista 3D' }[id],
    vistaMuro(tipo, caso, id).replace('<svg ', '<svg width="455" height="320" '),
    talud ? 'Superficie de falla circular en el talud de proyecto.' : 'Tramo representativo del muro. Cotas en metros.')).join('');
  const presiones = r.agua ? figura('Presiones estáticas', vistaMuro(tipo, caso, 'presiones').replace('<svg ', '<svg width="455" '),
    'Presiones en kPa. La subpresión crece desde la puntera hasta el talón.') : '';
  const mapas = mapasMuro(tipo, caso).map(m => figura(m.titulo,
    mapaIsovalores(m).replace('<svg ', '<svg width="470" '), m.nota)).join('');
  let curvas;
  if (talud) {
    const { dovelas } = detalleDovelas(d, tipo === 'circulo' ? d : r);
    curvas = grafica('Fuerzas por dovela', 'Círculo y suelo fijos. Las fuerzas motoras negativas se oponen al movimiento.',
      'Dovela (n.º)', 'Fuerza (kN/m)', ['motor', 'resistente'].map((k, j) => ({
        nombre: j ? 'Resistente' : 'Motora', datos: dovelas.map((f, i) => [i, f[k]]),
      })), dovelas.map(f => String(f.numero)));
  } else curvas = tipo === 'armado' ? pantalla(d, r) : muros(d, r);
  return `<section><h3>Esquema de diseño</h3>${esquema}${presiones}<h3>Gráficas de diseño</h3>${mapas}${curvas}</section>`;
}

// Zapata y otras apps importan estado desde documentoMuro sin cargar los motores
// de armado de Muro y Viga. Solo las memorias de esta app incorporan las gráficas.
function documentoConGraficas(tipo, entrada, resultado, ...secciones) {
  const html = documentoMuro(tipo, entrada, resultado, ...secciones);
  return html.replace(/<h2>\d+\. Observaciones<\/h2>/, titulo =>
    graficasMuro(tipo, { ok: true, entrada, resultado }) + titulo);
}

module.exports = { graficasMuro, documentoConGraficas };
