const { elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { escenaDatos } = require('../../../frava-canal/src/draw/vista3d');
const { ROTULO } = require('../calc/sanitario');
const { grupo, dimension, render } = require('./planosAgua');
const { geometriaCamara } = require('./vista3dCamara');
const { formatoBO: fmt } = require('./perfilAduccion');
const { PROYECTO_SANITARIO } = require('./documentoAgua');

const CODIGO_CAMARA = 'CI-01';
const FINO = 'C-ANNO-DIMS';
const TUBO = 'C-CANL-AGUA';
const metros = (v) => `${fmt(v, 3)} m`;

function elegirCamara(r, id) {
  return r.camaras.find((c) => c.id === id) ??
    r.camaras.reduce((elegida, c) => (!elegida || c.profundidad > elegida.profundidad ? c : elegida), undefined);
}

function vistasEstructura(escala, altoCorte = 74) {
  return [
    grupo([-66, 41], escala / 1000, 'PLANTA', 112),
    grupo([62, 41], escala / 1000, '3D sin escala', 112),
    grupo([-66, -52], escala / 1000, 'CORTE A-A', altoCorte),
    grupo([62, -52], escala / 1000, 'CORTE B-B', altoCorte),
  ];
}

function dibujarIsometria(vista, caras) {
  const { poligonos } = escenaDatos(caras, { ancho: 112, alto: 88, margen: 4 });
  for (const { puntos, relleno } of poligonos) {
    const vertices = puntos.map(([x, y]) => [x - 56, 40 - y]);
    vista.linea(vertices, TUBO, undefined, relleno);
    vista.linea([...vertices, vertices[0]], TUBO);
  }
}

function datosLaminaCamara(r, meta = {}, id) {
  const camara = elegirCamara(r, id);
  if (!r.ok || !camara) throw new RangeError('Calcula el colector antes de generar la lámina.');
  const { terreno, fondo, profundidad } = camara;
  const entradas = r.tramos.filter((t) => t.b === camara.id);
  const salida = r.tramos.find((t) => t.a === camara.id);
  const altoCorte = 84;
  const escala = elegirEscala(Math.max(50, (profundidad + 0.30) * 1000 / (altoCorte - 14),
    (1.20 + 2 * 0.20) * 1000 / 42));
  const k = 1000 / escala;
  const vistas = vistasEstructura(escala, altoCorte);
  for (const corte of vistas.slice(2)) corte.rotulos[0].valor += ` 1:${escala}`;
  const [planta, iso, longitudinal, transversal] = vistas;
  for (const radio of [0.6, 0.3]) {
    planta.linea(Array.from({ length: 49 }, (_, i) => {
      const a = i * Math.PI / 24;
      return [radio * k * Math.cos(a), radio * k * Math.sin(a)];
    }));
  }
  const muro = 0.6 * k, boca = 0.3 * k;
  const extremos = [...entradas.map((t) => ({ t, otra: t.a, entrada: true })),
    ...(salida ? [{ t: salida, otra: salida.b, entrada: false }] : [])];
  const camaras = new Map(r.camaras.map((c) => [c.id, c]));
  const direccion = ({ otra, entrada }) => {
    const c = camaras.get(otra);
    const dx = c.x - camara.x, dy = c.y - camara.y;
    return dx || dy ? Math.atan2(dy, dx) : entrada ? Math.PI : 0;
  };
  const eje = salida ? direccion(extremos.at(-1)) : extremos.length ? direccion(extremos[0]) + Math.PI : 0;
  for (const extremo of extremos) {
    const a = direccion(extremo) - eje;
    const u = Math.cos(a), v = Math.sin(a);
    const ancho = extremo.t.D * k / 2;
    const p = (longitud, desvio) => [longitud * u - desvio * v, longitud * v + desvio * u];
    for (const lado of [-ancho, ancho]) planta.linea([p(muro, lado), p(muro + 10, lado)], TUBO);
    planta.linea([p(0, 0), p(muro, 0)], TUBO, [2, 1]);
  }
  planta.linea([[-muro - 12, 0], [muro + 12, 0]], FINO, [2, 1]);
  planta.linea([[0, -muro - 12], [0, muro + 12]], FINO, [2, 1]);
  planta.texto(-muro - 15, 0, 'A');
  planta.texto(muro + 15, 0, 'A');
  planta.texto(0, -muro - 15, 'B');
  planta.texto(0, muro + 15, 'B');
  dimension(planta, [-muro, -39], [muro, -39], 'Ø interior 1,20 m');
  dimension(planta, [-boca, 35], [boca, 35], 'Ø boca 0,60 m');
  dibujarIsometria(iso, geometriaCamara(r, camara.id).caras);

  const y = (cota) => (cota - fondo - profundidad / 2) * k;
  const hombro = y(terreno - Math.min(0.35, profundidad / 3));
  for (const vista of [longitudinal, transversal]) {
    const espesor = 0.20 * k;
    const caja = (puntos) => {
      vista.linea(puntos, 'C-CANL-SECT', undefined, '#CED4D9');
      vista.linea([...puntos, puntos[0]]);
    };
    for (const lado of [-1, 1]) {
      caja([[lado * boca, y(terreno)], [lado * muro, hombro], [lado * muro, y(fondo)],
        [lado * (muro + espesor), y(fondo)], [lado * (muro + espesor), hombro],
        [lado * (boca + espesor), y(terreno)]]);
    }
    caja([[-muro - espesor, y(fondo)], [muro + espesor, y(fondo)],
      [muro + espesor, y(fondo) - espesor], [-muro - espesor, y(fondo) - espesor]]);
    caja([[-boca, y(terreno)], [boca, y(terreno)], [boca, y(terreno) + 0.10 * k], [-boca, y(terreno) + 0.10 * k]]);
    if (vista === transversal) {
      dimension(vista, [y(fondo), 32], [y(terreno), 32], metros(profundidad), true, 4);
    }
  }
  const cotaNivel = (borde, extremo, nivel, etiqueta) => {
    longitudinal.linea([[borde, nivel], [extremo, nivel]], FINO);
    longitudinal.linea([[extremo - 0.7, nivel - 0.7], [extremo + 0.7, nivel + 0.7]], FINO);
    longitudinal.texto((borde + extremo) / 2, nivel + 2, etiqueta, 2);
  };
  cotaNivel(boca + 0.20 * k, 55, y(terreno), `Terreno ${metros(terreno)}`);
  const base = y(fondo) - 0.20 * k;
  longitudinal.linea([[0, y(fondo)], [0, base - 1], [-12, base - 1]], FINO);
  longitudinal.texto(0, base - 4, `Fondo ${metros(fondo)}`, 2);
  for (const [tramo, signo, extremo] of [[entradas[0], -1, 'fondoB'], [salida, 1, 'fondoA']]) {
    if (!tramo) continue;
    const nivel = tramo[extremo];
    const borde = signo * muro;
    const exterior = signo * 32;
    const caida = camara.caidas.find((c) => c.tramo === tramo.id)?.caida ?? 0;
    longitudinal.linea([[exterior, y(nivel)], [borde, y(nivel)],
      [borde * 0.65, y(nivel)], [borde * 0.65, y(nivel - caida)], [0, y(fondo)]], TUBO);
    longitudinal.linea([[exterior, y(nivel + tramo.D)], [borde, y(nivel + tramo.D)]], TUBO);
    const nombre = signo < 0 ? 'Entrada' : 'Salida';
    longitudinal.texto(signo * 30, y(nivel + tramo.D) + 2, `${nombre} Ø ${fmt(tramo.D * 1000, 0)} mm`, 2);
    cotaNivel(exterior, signo * 61, y(nivel), `${nombre} ${metros(nivel)}`);
  }
  transversal.linea([[-boca, y(fondo) + 2], [0, y(fondo)], [boca, y(fondo) + 2]], TUBO);
  return {
    titulo: 'CÁMARA DE INSPECCIÓN', subtitulo: camara.id, escala, grupos: vistas,
    figura: (P) => vistas.map((v) => render(v, P)).join(''),
    filas: [
      ['Altura de muros', metros(profundidad), true],
      ['Diámetro interior', '1,20 m'], ['Diámetro de boca', '0,60 m'],
      ['Cota de terreno', metros(terreno)], ['Cota de fondo', metros(fondo)],
      ...entradas.map((t) => [`Entrada ${t.id}`, metros(t.fondoB)]),
      ...(salida ? [[`Salida ${salida.id}`, metros(salida.fondoA)]] : []),
      ['Caída máxima en cámara', metros(camara.caida)],
    ],
    notas: [ROTULO, 'NB 688:2007, 2.5.8 y Reglamento de elementos de inspección.',
      'Geometría hidráulica y espesores esquemáticos. Grosores ISO 128.'],
    cajetin: { proyecto: meta.proyecto || PROYECTO_SANITARIO, contenido: 'Cámara de inspección',
      lamina: CODIGO_CAMARA, elaborado: meta.usuario, fecha: meta.fecha, ...datosRevision(meta) },
  };
}

const htmlEstructura = (datos) => laminaA3Html(datos).html.replace('FRAVA Canal v', 'FRAVA Agua v');
const dxfEstructura = (datos) => dxfLaminaComun(datos).dxf.replace('FRAVA Canal v', 'FRAVA Agua v');
const laminaCamaraHtml = (...args) => htmlEstructura(datosLaminaCamara(...args));
const dxfCamara = (...args) => dxfEstructura(datosLaminaCamara(...args));

module.exports = { CODIGO_CAMARA, elegirCamara, datosLaminaCamara, laminaCamaraHtml, dxfCamara,
  vistasEstructura, dibujarIsometria, htmlEstructura, dxfEstructura };
