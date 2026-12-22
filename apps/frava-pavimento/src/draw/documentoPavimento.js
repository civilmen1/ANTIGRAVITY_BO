const { num, esc, CSS_BASE, cabecera, cuadroFirmas, codigoDocumento, pie } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { expo } = require('../../app.json');
const { campos, inicial, camposLosa, fuentes, origenLosa } = require('../ui/datos');
const { OBRAS } = require('../ui/menu');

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

function datosEntrada(tipo, entrada, origenes) {
  const filas = [];
  const ejemplo = inicial[tipo];
  for (const [clave, valor] of Object.entries(entrada)) {
    if (clave === 'vehiculos') continue;
    const capa = typeof valor === 'object';
    for (const [k, v] of Object.entries(capa ? valor : { [clave]: valor })) {
      const [nombre, unidad] = (fuentes[tipo] ? camposLosa : campos)[k];
      filas.push([(capa ? clave + ' · ' : '') + nombre, v, unidad,
        origenes?.[k] ?? origen(tipo, k, v, capa ? ejemplo[clave]?.[k] : ejemplo[k])]);
    }
  }
  const flota = (entrada.vehiculos || []).flatMap(v => {
    const modelo = ejemplo.vehiculos.find(m => m.nombre === v.nombre);
    return [[v.nombre + ' · TMDA', v.tmda, 'veh/día', origen(tipo, 'tmda', v.tmda, modelo?.tmda)],
      ...v.ejes.map(({ tipo: eje, cargaT }, i) => {
        const original = modelo?.ejes[i];
        return [v.nombre + ' · ' + (i + 1) + ' · ' + eje, cargaT, 't',
          original?.tipo === eje && original.cargaT === cargaT ? 'TESA-9 Cuadro 9.2' : 'Usuario'];
      })];
  });
  const columnas = ['Dato', 'Valor', 'Unidad', 'Origen'];
  return (flota.length ? tablaVial(flota, columnas) : '') + '<h3>Datos generales</h3>' + tablaVial(filas, columnas);
}

function documentoPavimento(tipo, entrada, r, datos, ecuaciones, filas, motivo, detalle = '', opciones = {}) {
  const losa = !!fuentes[tipo];
  const meta = { ...datos, proyecto: datos?.proyecto || 'Pavimentos', version: expo.version };
  const titulo = OBRAS.find(o => o.id === tipo).titulo;
  const codigo = codigoDocumento(tipo, entrada).replace(/^FC-/, 'FP-');
  const encabezado = cabecera({ titulo, subtitulo: opciones.subtitulo || (losa ? 'Losa de hormigón · MAR' : 'Pavimentos · AASHTO 93'), codigo, meta })
    .replace('colspan="3">FRAVA Canal v', 'colspan="3">FRAVA Pavimento v');
  const firmas = cuadroFirmas(meta).replace('Cálculo: FRAVA Canal v', 'Cálculo: FRAVA Pavimento v');
  const veredicto = r.cumple == null ? '' : r.cumple ? 'Cumple. ' : 'No cumple. ';
  const mensajes = [...r.avisos, ...r.notas];
  const metodo = opciones.metodo || (losa ? esc(r.notas[0]) + '. MAR designa las láminas del curso. Se usan unidades SI coherentes.'
    : `AASHTO 1993 · Guía de diseño de estructuras de pavimento.
    Logaritmos decimales salvo ln. ${tipo === 'transito' ? '' : 'AASHTO 93 es un método empírico. Zr = Φ⁻¹(1 − R/100). Módulos en psi y espesores en pulgadas en las ecuaciones.'}`);
  const cuerpo = `<h2>1. Datos de entrada</h2>${opciones.entradaHtml || datosEntrada(tipo, entrada, meta.origenes)}
    <h2>2. Método y ecuaciones</h2><p>${metodo}</p>
    ${ecuaciones.filter(Boolean).map(e => '<p class="eq">' + esc(e) + '</p>').join('')}
    <h2>3. Resultados</h2>${tablaVial(filas)}${detalle}
    <h2>4. Verificaciones</h2><p class="${r.cumple == null ? '' : r.cumple ? 'ok' : 'no'}">${veredicto}${esc(motivo)}</p>
    <h2>5. Observaciones</h2>${mensajes.length
      ? '<ul>' + mensajes.map(m => '<li>' + esc(m) + '</li>').join('') + '</ul>'
      : '<p>Sin observaciones.</p>'}${firmas.replace('<h2>8.', '<h2>6.')}`;
  return `<!doctype html><html lang="es-BO"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
    <style>${CSS_BASE} td,.eq{overflow-wrap:anywhere} h3{break-after:avoid} svg.grafico{display:block;width:366px;max-width:100%;margin:auto;break-inside:avoid}</style></head>
    <body>${encabezado}${cuerpo}
    ${pie(codigo, meta).replace('</footer>', ' · FRAVA Pavimento v' + expo.version + '</footer>')}</body></html>`;
}

const radio = r => ['Radio de rigidez relativa l', num(r.l, 3), 'm'];
const ecuacionRadio = 'MAR pp. 13–15 y 21. l = [E·h³ / (12·(1−ν²)·k)]^(1/4), con E en kPa y k en kN/m³.';

const svg = (alto, contenido) => `<svg class="grafico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 ${alto}" width="100%" font-size="13" font-family="sans-serif" fill="#142836">${contenido}</svg>`;

module.exports = { svg, documentoPavimento, radio, ecuacionRadio };
