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
  v.linea([[tapa / 2, tapa / 2], [tapa / 2 + 4, x + 9], [22, x + 9]], FINO);
  v.texto(35, x + 8, 'Tapa 0,60 × 0,60 m', 2);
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
    v.texto(xFuente - 6, 0, 'Afloramiento', 2, 90);
    v.texto(-22, x + 6, `Pantalla · ${r.pantalla.n} orificios`, 2);
  }
  v.linea([[-x, 3], [x, 3]], FINO, [2, 1]);
  v.linea([[3, -x], [3, x]], FINO, [2, 1]);
  v.texto(x + 4, 3, 'A', 2);
  v.texto(3, -x - 3, 'B', 2);
}

function corteVertiente(v, r, k, longitudinal) {
  const x = r.lado * k / 2, muro = Math.max(2, 0.15 * k);
  const exterior = x + muro;
  const fondo = -5 - r.alturaTotal * k / 2;
  const techo = fondo + r.alturaTotal * k;
  const subida = longitudinal ? r.lado * 0.015 * k : 0;
  const agua = fondo + (r.A + r.B + r.H) * k;
  const relleno = '#CED4D9';
  const salida = fondo + r.A * k;
  const tuberias = [
    ['Limpieza', fondo, r.Dlimpieza, -21],
    ['Salida', salida, r.entrada.Dc, -11],
    ['Rebose', agua, r.Drebose, 3],
  ];
  const macizo = (xx, yy, ancho, alto) => {
    if (alto > 0) rectangulo(v, xx, yy, ancho, alto, undefined, relleno);
  };
  macizo(-exterior, fondo - muro, 2 * exterior, muro);
  macizo(-exterior, fondo, muro, techo - fondo);
  macizo(-exterior, techo, 2 * exterior, muro);
  rectangulo(v, -0.30 * k, techo + muro, 0.60 * k, 0.05 * k, FINO);
  if (subida) v.linea([[-x, fondo + subida], [x, fondo]]);
  v.linea([[-x, agua], [x, agua]], AGUA, [3, 1]);

  const xc = longitudinal ? 55 : exterior + 7;
  dimension(v, [fondo, xc], [techo, xc], '', true);
  v.texto(32, -30, `Muros ${metros(r.alturaTotal)}`, 2);
  v.linea([[xc, fondo], [xc, -27], [32, -27]], FINO);
  if (!longitudinal) {
    macizo(x, fondo, muro, techo - fondo);
    if (!r.pantalla) {
      for (const xx of [-x / 2, 0, x / 2]) v.linea([[xx, fondo - muro - 5], [xx, fondo + 4]], AGUA);
      v.texto(-24, -29, 'Afloramiento de fondo', 2);
    } else {
      v.texto(-29, -29, 'Cámara y nivel de rebose', 2);
    }
    return;
  }

  let macizoDesde = fondo;
  for (const [nombre, y, D, fila] of tuberias) {
    const alto = D * k / 1000;
    macizo(x, macizoDesde, muro, y - macizoDesde);
    macizoDesde = Math.max(macizoDesde, y + alto);
    rectangulo(v, x, y, muro + 5, alto, AGUA);
    v.linea([[exterior + 5, y + alto / 2], [30, fila], [34, fila]], FINO);
    v.texto(43, fila - 0.7, nombre, 2);
  }
  macizo(x, macizoDesde, muro, techo - macizoDesde);
  const canastilla = fondo + (r.A + r.B / 2 - r.Dcan / 2000) * k;
  rectangulo(v, x - r.Lcan * k, canastilla, r.Lcan * k, r.Dcan * k / 1000, AGUA);
  const ejeCanastilla = x - r.Lcan * k / 2;
  const rotuloCanastilla = Math.min(ejeCanastilla, x - 8);
  v.linea([[ejeCanastilla, canastilla + r.Dcan * k / 1000], [rotuloCanastilla, agua - 4]], FINO);
  v.texto(rotuloCanastilla, agua - 3, 'Canastilla', 1.8);
  v.linea([[0, techo + muro], [0, techo + muro + 6], [5, techo + muro + 6], [5, techo + muro + 4]], AGUA);
  v.texto(0, techo + muro + 9, 'Ventilación con malla', 2);
  v.texto(0, -30, 'Piso 1,50 %', 2);
  if (r.pantalla) {
    const fuente = -exterior - 10;
    v.linea([[fuente, agua + 5], [fuente + 5, agua + 2], [-exterior, agua]], AGUA);
    v.linea([[-exterior, agua - 2], [-exterior, agua + 7]], AGUA);
    v.linea([[fuente, agua + 5], [fuente, 23], [-36, 23]], FINO);
    v.texto(-46, 22.3, 'Afloramiento', 2);
    v.linea([[-exterior, agua + 7], [-exterior, 15], [-36, 15]], FINO);
    v.texto(-43, 14.3, 'Pantalla', 2);
  }
  let nivel = fondo;
  const cota = -56;
  v.linea([[cota, fondo], [cota, fondo + (r.A + r.B + r.H + r.D + r.E) * k]], FINO);
  v.linea([[cota - 1, fondo], [cota + 1, fondo]], FINO);
  for (const [i, clave] of ['A', 'B', 'H', 'D', 'E'].entries()) {
    const proximo = nivel + r[clave] * k;
    const fila = -24 + 6 * i;
    v.linea([[cota - 1, proximo], [cota + 1, proximo]], FINO);
    v.linea([[cota, (nivel + proximo) / 2], [-52, fila], [-51, fila]], FINO);
    v.texto(-42, fila - 0.7, `${clave} ${metros(r[clave])}`, 2);
    nivel = proximo;
  }
}

function datosLaminaCaptacion(r, meta = {}) {
  if (!r.ok || r.requisitos) throw new RangeError('Calcula una vertiente válida antes de generar la lámina.');
  const escala = elegirEscala(Math.max(25, Math.max(r.lado, r.Lcan * 2) * 1000 / 44, r.alturaTotal * 1000 / 34));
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
