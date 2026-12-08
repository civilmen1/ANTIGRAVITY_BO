const { elegirEscala, ORIGEN_VISTAS } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { laminaTomaHtml, dxfToma, svgPlantaToma } = require('../../../frava-canal/src/draw/planos');
const { ROTULO, AGUERO } = require('../calc/captacion');
const { grupo, dimension, render } = require('./planosAgua');
const { vistasEstructura, dibujarIsometria, htmlEstructura, dxfEstructura } = require('./laminaCamara');
const { geometriaVertiente } = require('./vista3dCaptacion');
const { formatoBO: fmt } = require('./perfilAduccion');

const CODIGO = 'CV-01';
const FINO = 'C-ANNO-DIMS', AGUA = 'C-CANL-AGUA';
const metros = (v) => `${fmt(v)} m`;
const mm = (v) => `Ø ${fmt(v, 1)} mm`;
const rotularAgua = (texto) => texto.replaceAll('FRAVA Canal', 'FRAVA Agua');
const metaAgua = (meta) => ({ ...meta, proyecto: meta.proyecto || 'Sistema de agua potable' });

function rectangulo(v, x, y, ancho, alto, capa, relleno) {
  const puntos = [[x, y], [x + ancho, y], [x + ancho, y + alto], [x, y + alto]];
  if (relleno) v.linea(puntos, capa, undefined, relleno);
  v.linea([...puntos, puntos[0]], capa);
}

function plantaVertiente(v, r, k) {
  const ancho = r.lado * k, x = ancho / 2, tapa = 0.60 * k;
  rectangulo(v, -x, -x, ancho, ancho);
  rectangulo(v, -tapa / 2, -tapa / 2, tapa, tapa, FINO);
  v.texto(0, 0, 'Tapa 0,60 × 0,60 m', 2);
  dimension(v, [-x, -x - 8], [x, -x - 8], metros(r.lado));
  if (r.pantalla) {
    const orificio = r.entrada.dPantalla / 1000 * k;
    const xPantalla = -x - 4;
    v.linea([[xPantalla, -x], [xPantalla, x]]);
    for (let i = 0; i < r.pantalla.n; i++) {
      const y = (i - (r.pantalla.n - 1) / 2) * 4 * orificio;
      rectangulo(v, xPantalla - orificio / 2, y - orificio / 2, orificio, orificio, AGUA);
    }
    const xFuente = xPantalla - 9;
    v.linea([[xFuente, -x], [xFuente - 2, -x / 2], [xFuente + 2, 0], [xFuente - 2, x / 2], [xFuente, x]], AGUA);
    v.texto(xFuente - 2, 0, 'Afloramiento', 2, 90);
    v.texto(0, x + 6, `Pantalla · ${r.pantalla.n} orificios`, 2);
  }
  v.linea([[-x, 3], [x, 3]], FINO, [2, 1]);
  v.linea([[3, -x], [3, x]], FINO, [2, 1]);
  v.texto(x + 4, 3, 'A', 2);
  v.texto(3, -x - 3, 'B', 2);
}

function corteVertiente(v, r, k, longitudinal) {
  const x = r.lado * k / 2, muro = 0.12 * k;
  const fondo = -9 - r.alturaTotal * k / 2;
  const techo = fondo + r.alturaTotal * k;
  const subida = r.lado * 0.015 * k;
  const agua = fondo + (r.A + r.B + r.H) * k;
  const relleno = '#CED4D9';
  rectangulo(v, -x - muro, fondo - muro, 2 * (x + muro), muro, undefined, relleno);
  for (const borde of [-x - muro, x]) rectangulo(v, borde, fondo, muro, techo - fondo, undefined, relleno);
  rectangulo(v, -x - muro, techo, 2 * (x + muro), muro, undefined, relleno);
  rectangulo(v, -0.30 * k, techo + muro, 0.60 * k, 0.05 * k, FINO);
  v.linea([[-x, fondo + subida], [x, fondo]]);
  v.linea([[-x, agua], [x, agua]], AGUA, [3, 1]);
  const cota = x + muro + 23;
  dimension(v, [fondo, cota], [techo, cota], `Muros ${metros(r.alturaTotal)}`, true);
  if (!longitudinal) {
    if (!r.pantalla) {
      for (const xx of [-x / 2, 0, x / 2]) v.linea([[xx, fondo - muro - 5], [xx, fondo + 4]], AGUA);
      v.texto(0, fondo + 7, 'Afloramiento de fondo', 2);
    }
    return;
  }
  const tubo = (y, D) => rectangulo(v, x, y, muro + 9, D * k / 1000, AGUA);
  tubo(fondo + r.A * k, r.entrada.Dc);
  tubo(agua, r.Drebose);
  tubo(fondo, r.Dlimpieza);
  rectangulo(v, x - r.Lcan * k, fondo + (r.A + r.B / 2 - r.Dcan / 2000) * k, r.Lcan * k, r.Dcan * k / 1000, AGUA);
  v.linea([[0, techo + muro], [0, techo + muro + 7], [5, techo + muro + 7], [5, techo + muro + 4]], AGUA);
  v.texto(0, techo + muro + 10, 'Ventilación con malla', 2);
  for (const [nombre, y, destino] of [
    ['Rebose', agua, 11], ['Salida', fondo + r.A * k, 3], ['Limpieza', fondo, -5],
  ]) {
    v.linea([[x + muro + 9, y], [x + muro + 12, y], [x + muro + 12, destino - 1]], FINO);
    v.texto(x + muro + 13, destino, nombre, 2);
  }
  v.texto(0, fondo - muro - 5, 'Piso 1,50 %', 2);
  if (r.pantalla) {
    v.linea([[-x - muro - 12, agua + 5], [-x - muro - 7, agua + 2], [-x - muro, agua]], AGUA);
    v.texto(-x - muro - 10, agua + 9, 'Afloramiento', 2);
    v.texto(-x - muro - 10, agua + 3, 'Pantalla', 2);
  }
  let nivel = fondo;
  for (const [i, clave] of ['A', 'B', 'H', 'D', 'E'].entries()) {
    const proximo = nivel + r[clave] * k;
    const xc = -x - muro - 2;
    const ye = -27 + 5 * i;
    dimension(v, [nivel, xc], [proximo, xc], '', true);
    v.linea([[xc, (nivel + proximo) / 2], [xc - 3, ye - 1], [xc - 9, ye - 1]], FINO);
    v.texto(xc - 17, ye, `${clave} ${metros(r[clave])}`, 2);
    nivel = proximo;
  }
}

function datosLaminaCaptacion(r, meta = {}) {
  if (!r.ok || r.requisitos) throw new RangeError('Calcula una vertiente válida antes de generar la lámina.');
  const escala = elegirEscala(Math.max(25, r.lado * 1000 / 60, r.alturaTotal * 1000 / 36));
  const k = 1000 / escala;
  const vistas = vistasEstructura(escala);
  const [planta, iso, longitudinal, transversal] = vistas;
  plantaVertiente(planta, r, k);
  corteVertiente(longitudinal, r, k, true);
  corteVertiente(transversal, r, k, false);
  dibujarIsometria(iso, geometriaVertiente(r));
  const d = r.entrada;
  return {
    titulo: 'CAPTACIÓN DE VERTIENTE', subtitulo: r.tipo.toUpperCase(), escala, grupos: vistas,
    figura: (P) => vistas.map((v) => render(v, P)).join(''),
    filas: [
      ['Q diseño', `${fmt(d.Qdis)} L/s`], ['Q mín. de fuente', `${fmt(d.QminFuente)} L/s`],
      ['Q máx. de fuente', `${fmt(d.QmaxFuente)} L/s`], ['Salida', mm(d.Dc)],
      ['Criba', `${r.orificios} orificios de ${mm(d.dCriba)}`], ['Rebose', mm(r.Drebose)],
      ['Limpieza', mm(r.Dlimpieza)], ['Altura de muros', metros(r.alturaTotal), true], ['Lado interior', metros(r.lado)],
    ],
    notas: [ROTULO, AGUERO, ...r.notas, 'Grosores ISO 128.'],
    cajetin: { proyecto: metaAgua(meta).proyecto, contenido: 'Captación de vertiente', lamina: CODIGO,
      elaborado: meta.usuario, fecha: meta.fecha, ...datosRevision(meta) },
  };
}

function vistaCaptacion(r, tipo) {
  if (r.requisitos) {
    if (tipo === 'planta') return rotularAgua(svgPlantaToma(r));
    const html = laminaTomaHtml(r, metaAgua({})).html;
    const corte = html.match(/<g aria-label="CORTE A–A[^"]*">[\s\S]*?<\/g>/)?.[0];
    const [x, y] = ORIGEN_VISTAS;
    return corte ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x - 127} ${y - 17} 254 64">${rotularAgua(corte)}</svg>` : '';
  }
  const alto = tipo === 'planta' ? 112 : 74;
  const k = 1000 / datosLaminaCaptacion(r).escala;
  const v = grupo([0, 0], 1 / k, tipo === 'planta' ? 'PLANTA' : 'CORTE A-A', alto);
  if (tipo === 'planta') plantaVertiente(v, r, k);
  else corteVertiente(v, r, k, true);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 126 ${alto}">${render(v, (x, y) => [63 + x, alto / 2 - y])}</svg>`;
}

const tomaRotulada = (r) => ({ ...r, avisos: [ROTULO, ...r.avisos] });

function laminaCaptacionHtml(r, meta = {}) {
  if (!r.requisitos) return htmlEstructura(datosLaminaCaptacion(r, meta));
  return rotularAgua(laminaTomaHtml(tomaRotulada(r), metaAgua(meta)).html);
}

const dxfCaptacion = (r, meta = {}) => r.requisitos
  ? rotularAgua(dxfToma(tomaRotulada(r), metaAgua(meta))) : dxfEstructura(datosLaminaCaptacion(r, meta));

module.exports = { datosLaminaCaptacion, vistaCaptacion, laminaCaptacionHtml, dxfCaptacion };
