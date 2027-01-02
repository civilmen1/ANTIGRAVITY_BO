const { filasCuantia, pasosCuantia } = require('./cuantiasViga');
const { enCm, camposEnCm } = require('../../../frava-canal/src/draw/numero');
const { graficasViga } = require('./graficasViga');
const { pasosSeccion } = require('./desarrolloViga');
const { documentoHtml, num, desarrolloHtml, metodoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');
const { expo } = require('../../app.json');
const { norma } = require('../calc/observaciones');
const { campos, inicial, inicialV2 } = require('../ui/datos');
const { OBRAS } = require('../ui/menu');

const fuentes = {
  recubrimiento: 'NSR-10 C.7.7.1 · viga interior',
  xi: 'NSR-10 C.9-11 · 5 años o más',
  limiteViva: 'NSR-10 tabla C.9.5(b) · entrepiso',
  limiteTotal: 'NSR-10 tabla C.9.5(b) · elementos no susceptibles de daño',
};

function nombreSeccion(sec, i) {
  return (i + 1) + ' · ' + sec.forma + ' ' + (sec.b ?? sec.bw);
}

function valorEntrada(k, valor) {
  if (k === 'hormigones') return valor.map(h => h.nombre).join(' · ');
  if (k === 'secciones') return valor.map((s, i) => {
    const ala = s.forma === 'aislada' ? 'bf ' + s.bf : 'libre ' + s.alaLibre;
    return nombreSeccion(s, i) + (s.hf ? ', hf ' + s.hf + ', ' + ala : '');
  }).join(' / ');
  if (Array.isArray(valor)) return valor.join(k === 'barras' ? ' + ' : ', ');
  return valor;
}

function documentoViga({ tipo, metodo, pasos, filas, verificaciones: controles, columnas, criterio, resumenCaso }) {
  const { titulo, grupo } = OBRAS.find(o => o.id === tipo);
  const ejemplo = inicial[tipo] || inicialV2[tipo];
  const ecuaciones = inicialV2[tipo] ? [norma + '.', ...metodo] : [
    norma + '. Sección rectangular de hormigón de peso normal con una capa de acero de tracción. Se excluyen las vigas T y el diseño con doble armadura por resistencia.',
    ...metodo,
  ];
  function verificaciones(d, r) {
    return [...controles(d, r), ...filasCuantia(tipo, d, r)];
  }
  function html(d, r, datos) {
    const meta = { ...datos, proyecto: datos?.proyecto || grupo, version: expo.version };
    const visibles = camposEnCm(d, campos);
    const entradas = Object.entries(d).map(([k, valor]) => {
      const [nombre, unidad] = campos[columnas && k === 'wD' ? 'wDSinPeso' : k];
      const origen = JSON.stringify(valor) === JSON.stringify(ejemplo[k]) ? fuentes[k] || 'FRAVA Viga · ejemplo' : 'Usuario';
      return [nombre, valorEntrada(k, visibles[k]), unidad, origen];
    });
    const cuentas = [];
    if (pasos) pasos(d, r, cuentas, tipo === 'sismica' ? null : pasosSeccion(d, r, cuentas));
    pasosCuantia(cuentas, tipo, d, r);
    const desarrollo = cuentas.map(([grupo, concepto, cita, formula, sustitucion, valor, unidad, entero]) => {
      if (unidad === 'mm→cm') {
        const [simbolo, expresion] = formula.split(' = ');
        return { grupo, concepto, cita, formula: `${simbolo}Cm = (${expresion})/10`,
          sustitucion: `(${sustitucion})/10`, valor: valor / 10, unidad: 'cm',
          entero: entero && (red => entero(red) / 10) };
      }
      return { grupo, concepto, cita, formula, sustitucion, valor, unidad, entero };
    });
    const resultados = filas(r, d), pruebas = verificaciones(d, r);
    const barras = r.barras ?? d.barras;
    const cantidad = Array.isArray(barras) ? barras.filter(Boolean).join(' + ') : barras;
    const resumen = resumenCaso ? resumenCaso(d, r) : columnas ? pruebas : [
      ['Sección', (d.b ?? d.bw) + ' × ' + d.h, 'mm'],
      ...(tipo === 'cortante' ? [
        ['Estribos', r.s == null ? 'Sin estribos' : (d.ramas ?? 2) + ' ramas Ø' + (d.estribo ?? 10) + ' c/' + enCm(r.s) + ' cm'],
        ['Resistencia φVn', num(r.phiVn, 1), 'kN'],
      ] : [
        ['Armado', cantidad ? cantidad + ' Ø' + (d.diametro ?? 16) + ' mm' : 'Sin solución'],
        tipo === 'flexion' || tipo === 'flexionT' ? ['Resistencia φMn', num(r.phiMn, 1), 'kN·m']
          : ['Flecha total', num(r.flechaTotal, 2), 'mm'],
      ]),
    ];
    const documento = documentoHtml({ app: 'Viga', prefijo: 'FV', titulo, meta, tipo, entrada: d, subtitulo: grupo,
    controles: columnas ? [] : pruebas, comparativa: columnas ? 'Alternativas de diseño' : '',
      css: `figure{display:inline-block;width:100%;vertical-align:top}
        figcaption{break-after:auto}
        @media print{.longitudinal text{font-size:3.2px}}`,
      resumen,
      detalle: columnas ? tablaVial(pruebas, ['Estado', 'Filas']) : '',
    avisos: r.avisos, notas: r.notas,
    secciones: `<h2>Datos de entrada</h2><h3>Datos generales</h3>${tablaVial(entradas, ['Dato', 'Valor', 'Unidad', 'Origen'])}
      <h2>Método y ecuaciones</h2>${metodoHtml(ecuaciones)}${desarrolloHtml(desarrollo, d)}
      <h2>Resultados</h2>${tablaVial(resultados, columnas, columnas ? 'alternativas' : '')}` });
    return documento.replace(/<h2>\d+\. Observaciones<\/h2>/, titulo =>
      graficasViga(tipo, { ok: true, entrada: d, resultado: r }) + titulo);
  }
  return { tipo, titulo, filas, verificaciones, html, criterio };
}

module.exports = { documentoViga, estado, nombreSeccion };
