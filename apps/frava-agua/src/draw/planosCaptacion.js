const { elegirEscala, ORIGEN_VISTAS } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { laminaTomaHtml, dxfToma, svgPlantaToma } = require('../../../frava-canal/src/draw/planos');
const { ROTULO, AGUERO } = require('../calc/captacion');
const { grupo, dimension, render } = require('./planosAgua');
const { vistasEstructura, dibujarIsometria, htmlEstructura, dxfEstructura, seccionRayada } = require('./laminaCamara');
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
  dimension(v, [-x, -x - 10], [x, -x - 10], metros(r.lado));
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
  v.texto(-x - 2, 3, 'A', 2);
  v.texto(3, x + 3, 'B', 2);
  v.texto(x + 4, 3, 'A', 2);
  v.texto(3, -x - 3, 'B', 2);
}

function corteVertiente(v, r, k, longitudinal) {
  const centro = longitudinal ? 1 : 0;
  const semi = r.lado * k / 2;
  const muro = 0.20 * k;
  const izquierda = centro - semi, derecha = centro + semi;
  const fondo = -4 - r.alturaTotal * k / 2, techo = fondo + r.alturaTotal * k;
  const agua = fondo + (r.A + r.B + r.H) * k;
  const salida = fondo + r.A * k;
  const macizo = (x, y, ancho, alto) => {
    if (alto > 0) seccionRayada(v, [[x, y], [x + ancho, y], [x + ancho, y + alto], [x, y + alto]]);
  };
  macizo(izquierda - muro, fondo - muro, 2 * (semi + muro), muro);
  macizo(izquierda - muro, fondo, muro, techo - fondo);
  macizo(izquierda - muro, techo, 2 * (semi + muro), muro);
  macizo(centro - 0.30 * k, techo + muro, 0.60 * k, 0.05 * k);
  v.linea([[izquierda, agua], [derecha, agua]], AGUA, [3, 1]);

  const cotaMuros = derecha + muro + 5;
  if (longitudinal) {
    v.linea([[derecha + muro, techo], [47, techo]], FINO);
    v.texto(50, techo + muro + 5, `Muros ${metros(r.alturaTotal)}`, 2);
  } else {
    dimension(v, [fondo, cotaMuros], [techo, cotaMuros], '', true);
    for (const nivel of [fondo, techo]) v.linea([[derecha + muro, nivel], [cotaMuros + 1, nivel]], FINO);
    v.texto(cotaMuros, techo + muro + 4, `Muros ${metros(r.alturaTotal)}`, 2);
  }
  if (!longitudinal) {
    macizo(derecha, fondo, muro, techo - fondo);
    const radio = r.entrada.Dc * k / 2000;
    const ejeSalida = salida + radio;
    v.linea(Array.from({ length: 33 }, (_, i) => {
      const angulo = i * Math.PI / 16;
      return [radio * Math.cos(angulo), ejeSalida + radio * Math.sin(angulo)];
    }), AGUA);
    v.linea([[radio, ejeSalida], [5, ejeSalida + 5], [10, ejeSalida + 5]], FINO);
    v.texto(6, ejeSalida + 7, 'Salida', 2);
    if (!r.pantalla) {
      for (const x of [-semi / 2, 0, semi / 2]) v.linea([[x, fondo - muro - 4], [x, fondo]], AGUA);
    }
    return;
  }

  const tuberias = [
    ['Limpieza', fondo, r.Dlimpieza, -26],
    ['Salida', salida, r.entrada.Dc, -14],
    ['Rebose', agua, r.Drebose, 6],
  ];
  let macizoDesde = fondo;
  for (const [nombre, y, D, fila] of tuberias) {
    const alto = D * k / 1000;
    macizo(derecha, macizoDesde, muro, y - macizoDesde);
    macizoDesde = Math.max(macizoDesde, y + alto);
    rectangulo(v, derecha, y, muro + 3, alto, AGUA);
    v.linea([[derecha + muro + 3, y + alto / 2], [derecha + muro + 5, fila], [61, fila]], FINO);
    v.texto(52, fila + 2, nombre, 2);
  }
  macizo(derecha, macizoDesde, muro, techo - macizoDesde);

  const canastilla = salida + (r.B / 2 - r.Dcan / 2000) * k;
  const altoCriba = r.Dcan * k / 1000;
  rectangulo(v, derecha - r.Lcan * k, canastilla, r.Lcan * k, altoCriba, AGUA);
  v.linea([[derecha - 2, canastilla + altoCriba], [derecha + muro + 5, -4], [61, -4]], FINO);
  v.texto(52, -2, 'Canastilla', 2);
  v.linea([[centro, techo + muro], [centro, techo + muro + 4],
    [centro + 5, techo + muro + 4], [centro + 5, techo + muro + 2]], AGUA);
  v.texto(3, techo + muro + 6, 'Ventilación con malla', 2);

  const subida = r.lado * 0.015 * k;
  v.linea([[izquierda, fondo + subida], [derecha, fondo]]);
  v.linea([[centro, fondo + subida / 2], [centro, fondo - muro - 3], [14, fondo - muro - 3]], FINO);
  v.texto(24, fondo - muro - 3.7, 'Piso 1,50 %', 2);

  if (r.pantalla) {
    const fuente = izquierda - muro - 5;
    v.linea([[fuente, agua + 5], [fuente + 3, agua + 2], [izquierda, agua]], AGUA);
    v.linea([[izquierda - muro, agua - 2], [izquierda - muro, agua + 7]], AGUA);
    v.linea([[fuente, agua + 5], [fuente, 21], [-60, 21]], FINO);
    v.texto(-48, 23, 'Afloramiento', 2);
    v.linea([[izquierda - muro, agua + 7], [izquierda - muro, 28], [-41, 28]], FINO);
    v.texto(-35, 30, 'Pantalla', 2);
  }
  let nivel = fondo;
  const cota = -47;
  const claves = ['A', 'B', 'H', 'D', 'E'];
  v.linea([[cota, fondo], [cota, fondo + claves.reduce((suma, clave) => suma + r[clave], 0) * k]], FINO);
  v.linea([[cota - 1, fondo], [cota + 1, fondo]], FINO);
  for (const [i, clave] of claves.entries()) {
    const proximo = nivel + r[clave] * k;
    const fila = -26 + 8 * i;
    v.linea([[cota - 1, proximo], [cota + 1, proximo]], FINO);
    v.linea([[cota, (nivel + proximo) / 2], [cota - 2, fila], [-62, fila]], FINO);
    v.texto(-55.5, fila + 2, `${clave} ${metros(r[clave])}`, 1.7);
    nivel = proximo;
  }
}

function datosLaminaCaptacion(r, meta = {}) {
  if (!r.ok || r.requisitos) throw new RangeError('Calcula una vertiente válida antes de generar la lámina.');
  const escala = elegirEscala(Math.max(20, (r.lado + 0.40) * 1000 / 78, r.Lcan * 1000 / 42, (r.alturaTotal + 0.40) * 1000 / 49));
  const k = 1000 / escala;
  const vistas = vistasEstructura(escala);
  const [planta, iso, longitudinal, transversal] = vistas;
  for (const corte of [longitudinal, transversal]) corte.rotulos[0].valor += ` 1:${escala}`;
  plantaVertiente(planta, r, k);
  corteVertiente(longitudinal, r, k, true);
  corteVertiente(transversal, r, k, false);
  dibujarIsometria(iso, geometriaVertiente(r));
  const d = r.entrada;
  return {
    titulo: 'CAPTACIÓN DE VERTIENTE', subtitulo: 'Captación de vertiente de ' + r.tipo, escala, grupos: vistas,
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
