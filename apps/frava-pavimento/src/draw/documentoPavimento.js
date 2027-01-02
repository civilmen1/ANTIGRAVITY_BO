const { enCm } = require('../../../frava-canal/src/draw/numero');
const { dato } = require('../../../frava-canal/src/costos/memoriaCostos');
const { cuentaGrupo, desarrolloHtml, deDetalle, esc, num, control, documentoHtml, metodoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { calcularTransito } = require('../calc/transito');
const { expo } = require('../../app.json');
const { campos, inicial, camposLosa, fuentes, origenLosa } = require('../ui/datos');
const { OBRAS } = require('../ui/menu');

const desarrollos = { ...require('./desarrolloAashto'), ...require('./desarrolloLosa'),
  ...require('./desarrolloPca'), ...require('./desarrolloPiso') };

function origen(tipo, clave, valor, ejemplo) {
  if (fuentes[tipo]) return origenLosa(tipo, clave, valor);
  if (valor !== ejemplo) return 'Usuario';
  if (tipo === 'rigido') return 'DAP-04 p. 42–43';
  if (tipo === 'flexible') {
    if (clave === 'redondeo') return 'FRAVA · paso inicial';
    return clave === 'subbaseMin' ? 'DAP-03 p. 77' : 'GUAY p. 1';
  }
  if (['crecimiento', 'anios', 'pavimento', 'tmda'].includes(clave)) return 'FRAVA · ejemplo';
  return ['DS', 'DL'].includes(clave) ? 'TESA-9 p. 9-7' : 'TESA-9 p. 9-6';
}

function heredado(origenes, clave) {
  return origenes?.[clave] != null && origenes[clave] !== 'Usuario';
}

function datosEntrada(tipo, entrada, origenes) {
  const filas = [];
  const ejemplo = inicial[tipo];
  for (const [clave, valor] of Object.entries(entrada)) {
    if (['vehiculos', 'estaciones', 'transito'].includes(clave) || valor == null) continue;
    const capa = typeof valor === 'object';
    for (const [k, v] of Object.entries(capa ? valor : { [clave]: valor })) {
      const [nombre, unidad] = (fuentes[tipo] ? camposLosa : campos)[k];
      const inicial = capa ? ejemplo[clave]?.[k] : ejemplo[k];
      // Las resistencias del ejemplo se convierten de psi a MPa en datos.js.
      const convertido = v === inicial && ['Mr', 'E', 'Sc', 'Ec'].includes(k);
      filas.push([(capa ? clave + ' · ' : '') + nombre, k === 'separacion' ? enCm(v * 1000) : convertido || heredado(origenes, k) ? num(v) : dato(v), unidad,
        origenes?.[k] ?? origen(tipo, k, v, inicial)]);
    }
  }
  const flota = (entrada.vehiculos || []).flatMap(v => {
    const modelo = ejemplo.vehiculos.find(m => m.nombre === v.nombre);
    return [[v.nombre + ' · TMDA', dato(v.tmda), 'veh/día', origen(tipo, 'tmda', v.tmda, modelo?.tmda)],
      ...v.ejes.map(({ tipo: eje, cargaT }, i) => {
        const original = modelo?.ejes[i];
        return [v.nombre + ' · ' + (i + 1) + ' · ' + eje, dato(cargaT), 't',
          original?.tipo === eje && original.cargaT === cargaT ? 'TESA-9 Cuadro 9.2' : 'Usuario'];
      })];
  });
  const columnas = ['Dato', 'Valor', 'Unidad', 'Origen'];
  let adicionales = '';
  if (entrada.estaciones) adicionales += '<h3>Estaciones</h3>' + tablaVial(entrada.estaciones.map((e, i) =>
    [i + 1, dato(e.meses), dato(e.Mr), dato(e.E) ?? '—']), ['Estación', 'Meses', 'Mr (MPa)', 'E opcional (MPa)']);
  if (entrada.transito) adicionales += '<h3>Tránsito supuesto</h3>' + datosEntrada('transito', entrada.transito);
  return adicionales + (flota.length ? tablaVial(flota, columnas) : '') + '<h3>Datos generales</h3>' + tablaVial(filas, columnas);
}

function documentoPavimento(tipo, entrada, r, datos, ecuaciones, filas, motivo, detalle = '', opciones = {}) {
  const losa = !!fuentes[tipo];
  const meta = { ...datos, proyecto: datos?.proyecto || 'Pavimentos', version: expo.version };
  const titulo = OBRAS.find(o => o.id === tipo).titulo;
  const metodo = opciones.metodo || (losa ? esc(r.notas[0]) + '. MAR designa las láminas del curso. Se usan unidades SI coherentes.'
    : `AASHTO 1993 · Guía de diseño de estructuras de pavimento.
    Logaritmos decimales salvo ln. ${tipo === 'transito' ? '' : 'AASHTO 93 es un método empírico. Zr = Φ⁻¹(1 − R/100). Módulos en psi y espesores en pulgadas en las ecuaciones.'}`);
  const controles = opciones.controles ?? [];
  switch (tipo) {
    case 'flexible':
      controles.push(control('Número estructural · DAP-03 p. 72–73', r.SNtotal, r.SN3, '', r.SNtotal >= r.SN3 - 1e-9, true, 3));
      break;
    case 'rigido':
      controles.push(['Espesor requerido · DAP-04 p. 41', num(r.Dreq, 2) + ' cm', '12.70–35.56 cm', r.Dreq >= 12.7 && r.Dreq <= 35.56 ? 'Cumple' : 'No cumple']);
      break;
    case 'juntas':
      controles.push(control('Longitud · MAR p. 39', entrada.L, r.longitudMaxima, 'm', r.cumpleLongitud),
        control('Abertura · MAR p. 37', r.abertura, 1, 'mm', r.trabazon));
      break;
    case 'amarre':
      controles.push(deDetalle(control('Separación · FHWA, MAR p. 35', r.separacion * 100, 120, 'cm', r.separacion <= 1.20, false, 0)),
        control('Adherencia · MAR p. 34', r.adherencia, 2400, 'kPa', r.adherencia <= 2400, false, 0));
      break;
    case 'losa':
      controles.push(deDetalle(control('Lado equivalente', 1.772 * entrada.a, r.l, 'm', 1.772 * entrada.a < r.l, false, 3, '< ' + num(r.l) + ' m')));
      break;
    case 'pasadores':
      controles.push(control('Esfuerzo portante · ACI', r.esfuerzo, r.admisible, 'MPa', r.cumple));
      break;
    case 'pca':
    case 'piso':
      if (r.h == null) controles.push(['Espesor', 'Sin solución', 'Intervalo de la curva', 'No cumple']);
      else if (tipo === 'pca') controles.push(control('Fatiga · PCA', r.fatiga, 100, '%', r.fatiga <= 100),
        control('Erosión · PCA', r.erosion, 100, '%', r.erosion <= 100));
      else controles.push(control('Relación máxima', r.relacionMaxima, 1, '', r.cumple, false, 3));
      break;
  }
  const espesor = ['Espesor de losa', num(entrada.h), 'm'];
  function seleccionar() {
    switch (tipo) {
      case 'flexible': return [...r.capas.map(({ D }, i) => [['Carpeta', 'Base', 'Subbase'][i], num(D, 1), 'cm']), filas.find(f => f[0] === 'Número estructural adoptado')];
      case 'rigido': return filas.slice(-3);
      case 'transito': return [filas[1], filas[0]];
      case 'pca': return [filas[2], filas[3], filas[4], filas[0]].filter(Boolean);
      case 'piso': return r.h == null ? [filas[0], ['Cargas', entrada.cargas.length]] : filas.slice(0, 4);
      case 'losa': return [espesor, filas[0], filas[1]];
      case 'juntas': return [espesor, filas[2], filas[4]];
      case 'amarre': return [espesor, filas[1], filas[3], filas[6]];
      case 'pasadores': return [espesor, ['Diámetro de tabla', num(r.diametroTabla, 1), 'mm'],
        ['Longitud de tabla', num(r.longitudTabla, 2), 'm'], ['Pasadores', r.pasadores]];
    }
  }
  const pasos = [];
  const datosIngresados = Object.fromEntries(Object.entries(entrada).filter(([k]) => !heredado(meta.origenes, k)));
  (opciones.desarrollo ?? desarrollos[tipo])(pasos, entrada, r, opciones.factores, heredado(meta.origenes, 'h'));
  const datosResumen = opciones.resumen ?? seleccionar();
  if (r.estaciones) {
    const flexible = tipo === 'flexible';
    detalle += '<h3>Daño por estación</h3>' + tablaVial(r.estaciones.map(f => [
      dato(f.meses), num(f.Mr), ...(flexible ? [num(f.uf, 5)] :
        [num(f.kInf, 2), f.kRf == null ? '—' : num(f.kRf, 2), num(f.ur, 2)]),
    ]), ['Meses', 'Mr (MPa)', ...(flexible ? ['uf'] : ['k∞ (MPa/m)', 'krf (MPa/m)', 'ur'])]);
  }
  if (r.contraste) {
    const c = r.contraste, flexible = tipo === 'flexible';
    const clave = flexible ? 'SN' : 'D';
    const trafico = { ...entrada.transito, [clave]: c.adoptado };
    desarrollos.transito(pasos, entrada.transito, calcularTransito(entrada.transito).resultado, 'Tránsito con la estructura supuesta');
    desarrollos.transito(pasos, trafico, calcularTransito(trafico).resultado, 'Tránsito con la estructura adoptada');
    const p = cuentaGrupo(pasos, 'Contraste del tránsito', { ...c }, flexible ? 'DAP-03 p. 46' : 'DAP-04 p. 12');
    p('Cambio relativo', 'cambio = (W18adoptado/W18supuesto − 1)·100', c.diferencia, '%');
    filas.push(['Ejes equivalentes con la estructura adoptada', num(c.W18adoptado, 0), 'ejes']);
    detalle += '<h3>Contraste del tránsito</h3>' + tablaVial([
      ['Supuesto', num(c.supuesto), num(c.W18supuesto, 0)],
      ['Adoptado', num(c.adoptado), num(c.W18adoptado, 0)]],
      ['Diseño', flexible ? 'SN' : 'Losa (cm)', 'W18 (ejes)']) +
      '<p>Diferencia ' + num(c.diferencia, 2) + ' % · ' + (c.cumple ? 'Cumple' : 'No cumple') + '</p>';
    r.controlesContraste.forEach(({ valor, limite, cumple }, i) => {
      if (limite == null) return;
      // A1 y el total ya se desarrollaron al dimensionar las capas.
      if (flexible && i === 1) {
        const [carpeta, base] = r.capas;
        cuentaGrupo(pasos, 'Contraste del tránsito', { A1: carpeta.SN, A2: base.SN }, 'DAP-03 p. 72')(
          'Aporte acumulado sobre la subbase', 'aporte = A1 + A2', valor);
      }
      // Con tres decimales un déficit mínimo parecería un empate.
      controles.push(control('Contraste · ' + (flexible ? 'SN' + (i + 1) + ' · DAP-03 p. 72' : 'Losa · DAP-04 p. 11'),
        valor, limite, flexible ? '' : 'cm', cumple, true, Math.abs(valor - limite) < 0.001 ? 5 : 3));
    });
  }
  return documentoHtml({ app: 'Pavimento', prefijo: 'FP', tipo, entrada, titulo, meta,
    subtitulo: opciones.subtitulo || (losa ? 'Losa de hormigón · MAR' : 'Pavimentos · AASHTO 93'),
    comparativa: opciones.comparativa, resumen: datosResumen, controles, avisos: r.avisos, notas: r.notas,
    css: `svg.grafico{display:block;width:366px;max-width:100%;margin:auto}
      .diseno svg{display:block;width:100%;height:auto;max-height:110mm;margin:auto}
      .diseno figcaption{break-after:auto}
      @media print{.diseno svg text[font-size="2.3"]{font-size:2.8px}}`,
    secciones: `<h2>Datos de entrada</h2>${opciones.entradaHtml || datosEntrada(tipo, entrada, meta.origenes)}
      <h2>Método y ecuaciones</h2><p>${metodo}</p>${metodoHtml(ecuaciones)}${desarrolloHtml(pasos, datosIngresados)}
      ${'<h2>Resultados</h2>' + tablaVial(filas)}${detalle}`,
    detalle: '<p>' + esc(motivo) + '</p>' + figurasDiseno(tipo, { ok: true, entrada, resultado: r, via: meta.via }, opciones.factores) });
}

const radio = r => ['Radio de rigidez relativa l', num(r.l, 3), 'm'];
const ecuacionRadio = 'MAR pp. 13–15 y 21. Para el radio de rigidez se usan E en kPa y k en kN/m³.';

const svg = (alto, contenido) => `<svg class="grafico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 ${alto}" width="100%" font-size="13" font-family="sans-serif" fill="#142836">${contenido}</svg>`;

module.exports = { dato, svg, documentoPavimento, radio, ecuacionRadio };

function figurasDiseno(tipo, caso, factores) {
  const { idsVistas, vistaPavimento } = require('./vistasPavimento');
  const { mapasPavimento } = require('./mapasPavimento');
  const { mapaIsovalores } = require('../../../frava-canal/src/draw/isovalores');
  const { graficasPavimento } = require('./graficasPavimento');
  const figura = ({ titulo, xml, nota }) =>
    `<figure class="diseno"><h3>${esc(titulo)}</h3>${xml}<figcaption>${esc(nota || '')}</figcaption></figure>`;
  const vistas = idsVistas(tipo, caso.resultado).filter(id =>
    id === '3d' || !['piso', 'pca'].includes(tipo) || caso.resultado.h == null);
  const esquema = vistas.map(id => {
    const v = vistaPavimento(tipo, caso, id);
    if (!v) return '';
    return figura({ ...v, titulo: { planta: 'Planta', perfil: 'Perfil', '3d': 'Vista 3D esquemática' }[id] });
  }).join('');
  const mapas = mapasPavimento(tipo, caso).map(m => figura({ ...m, xml: mapaIsovalores(m) })).join('');
  const curvas = graficasPavimento(tipo, caso.entrada, caso.resultado, factores).map(figura).join('');
  return (esquema ? '<h3>Esquema de diseño</h3>' + esquema : '') + '<h3>Gráficas de diseño</h3>' + mapas + curvas;
}
