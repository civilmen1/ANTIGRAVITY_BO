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
  return typeof valor === 'number' ? Number(valor.toPrecision(9)) : valor;
}

function documentoViga({ tipo, metodo, pasos, filas, verificaciones, columnas, criterio }) {
  const { titulo, grupo } = OBRAS.find(o => o.id === tipo);
  const ejemplo = inicial[tipo] || inicialV2[tipo];
  const ecuaciones = inicialV2[tipo] ? [norma + '.', ...metodo] : [
    norma + '. Sección rectangular de hormigón de peso normal con una capa de acero de tracción. Se excluyen las vigas T y el diseño con doble armadura por resistencia.',
    pasos ? '' : 'En mm, N y MPa, d = h − recubrimiento − estribo − db/2. Área de cada barra de diámetro db = π·db²/4.',
    ...metodo,
  ];
  function html(d, r, datos) {
    const meta = { ...datos, proyecto: datos?.proyecto || grupo, version: expo.version };
    const entradas = Object.entries(d).map(([k, valor]) => {
      const [nombre, unidad] = campos[columnas && k === 'wD' ? 'wDSinPeso' : k];
      const origen = JSON.stringify(valor) === JSON.stringify(ejemplo[k]) ? fuentes[k] || 'FRAVA Viga · ejemplo' : 'Usuario';
      return [nombre, valorEntrada(k, valor), unidad, origen];
    });
    const desarrollo = pasos && [
      { grupo: 'Sección', concepto: 'Canto útil', cita: 'Geometría', formula: 'd = h − rec − de − db/2',
        sustitucion: `${d.h} − ${d.recubrimiento ?? 40} − ${d.estribo ?? 10} − ${d.diametro ?? 16}/2`,
        valor: num(r.d, 2), unidad: 'mm' },
      ...pasos(d, r),
    ];
    const resultados = filas(r, d), pruebas = verificaciones(d, r);
    const barras = r.barras ?? d.barras;
    const cantidad = Array.isArray(barras) ? barras.filter(Boolean).join(' + ') : barras;
    const resumen = columnas ? pruebas : [
      ['Sección', (d.b ?? d.bw) + ' × ' + d.h, 'mm'],
      ...(tipo === 'cortante' ? [
        ['Estribos', r.s == null ? 'Sin estribos' : (d.ramas ?? 2) + ' ramas Ø' + (d.estribo ?? 10) + ' c/' + r.s + ' mm'],
        ['Resistencia φVn', num(r.phiVn, 1), 'kN'],
      ] : [
        ['Armado', cantidad ? cantidad + ' Ø' + (d.diametro ?? 16) + ' mm' : 'Sin solución'],
        tipo === 'flexion' || tipo === 'flexionT' ? ['Resistencia φMn', num(r.phiMn, 1), 'kN·m']
          : ['Flecha total', num(r.flechaTotal, 2), 'mm'],
      ]),
    ];
    return documentoHtml({ app: 'Viga', prefijo: 'FV', titulo, meta, tipo, entrada: d, subtitulo: grupo,
    controles: columnas ? [] : pruebas, comparativa: columnas ? 'Alternativas de diseño' : '',
      resumen,
      detalle: columnas ? tablaVial(pruebas, ['Estado', 'Filas']) : '',
    avisos: r.avisos, notas: r.notas,
    secciones: `<h2>Datos de entrada</h2><h3>Datos generales</h3>${tablaVial(entradas, ['Dato', 'Valor', 'Unidad', 'Origen'])}
      <h2>Método y ecuaciones</h2>${metodoHtml(ecuaciones)}${desarrolloHtml(desarrollo)}
      <h2>Resultados</h2>${tablaVial(resultados, columnas, columnas ? 'alternativas' : '')}` });
  }
  return { tipo, titulo, filas, verificaciones, html, criterio };
}

module.exports = { documentoViga, estado, nombreSeccion };
