const { escena, extruir } = require('../../../frava-canal/src/draw/vista3d');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { texto } = require('./graficosPoblacion');
const { formatoBO: fmt } = require('./perfilAduccion');
const { grupo, dimension, render } = require('./planosAgua');
const { vistasEstructura, dibujarIsometria, htmlEstructura, dxfEstructura } = require('./laminaCamara');
const { vistaPlantaSanitario, vistaPerfilSanitario } = require('./esquemasSanitario');
const { ROTULO: ROTULO_SANITARIO } = require('../calc/sanitario');
const { ROTULO, intensidadIDF } = require('../calc/pluvial');
const { FUENTE } = require('../calc/sumideros');

const PROYECTO_PLUVIAL = 'Sistema de drenaje pluvial';
const CODIGO_SUMIDERO = 'SP-01';
const FINO = 'C-ANNO-DIMS', AGUA = 'C-CANL-AGUA';
const AZUL = '#0B6AA8', TINTA = '#243D4C';
const svg = (contenido) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 270">${contenido}</svg>`;
const linea = (puntos, color = TINTA, dash = '') =>
  `<polyline points="${puntos.map((p) => p.join(',')).join(' ')}" stroke="${color}" stroke-width="1.6" stroke-dasharray="${dash}" fill="none"/>`;
const etiqueta = (x, y, valor, ancla = 'middle') => texto(x, y, valor, { ancla, tamano: 11, color: TINTA });
const metros = (v) => `${fmt(v)} m`;

const vistaPlantaPluvial = (r) => vistaPlantaSanitario(r).replace(ROTULO_SANITARIO, ROTULO);
const vistaPerfilPluvial = (r) => vistaPerfilSanitario(r).replace(ROTULO_SANITARIO, ROTULO);

function curvaIdfSvg(d) {
  try {
    const duraciones = Array.from({ length: 56 }, (_, i) => 5 + i);
    const puntos = duraciones.map((t) => ({ t, ...intensidadIDF({ ...d, t }) }));
    const max = Math.max(...puntos.flatMap(({ i, base }) => [i, base]));
    const x = (t) => 68 + (t - 5) * 6.8;
    const y = (i) => 214 - i * 174 / max;
    return svg(etiqueta(250, 18, `Curva IDF · Tr ${fmt(d.f)} años · factor ${fmt(d.factorClimatico ?? 1)}`) +
      etiqueta(72, 34, 'I (mm/h)', 'start') + etiqueta(254, 258, 'Duración (min)') +
      linea([[68, 38], [68, 214], [447, 214]]) +
      [5, 15, 30, 45, 60].map((t) => etiqueta(x(t), 229, t)).join('') +
      [0, 0.25, 0.5, 0.75, 1].map((f) => linea([[68, y(max * f)], [447, y(max * f)]], '#B4C2C8', '3 3') +
        etiqueta(61, y(max * f) + 3, fmt(max * f, 1), 'end')).join('') +
      linea(puntos.map((p) => [x(p.t), y(p.i)]), AZUL) +
      linea(puntos.map((p) => [x(p.t), y(p.base)]), '#A43826', '4 3') +
      linea([[97, 242], [118, 242]], AZUL) + etiqueta(124, 246, 'Con factor', 'start') +
      linea([[258, 242], [279, 242]], '#A43826', '4 3') + etiqueta(285, 246, 'Intensidad base', 'start'));
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return svg(etiqueta(240, 126, 'Revisa los datos de la curva IDF.'));
  }
}

function seccionCuneta(r) {
  const { y, transversal } = r.entrada;
  const k = Math.min(155, 265 / r.T);
  const borde = 85, fondo = 183;
  const finAgua = borde + r.T * k;
  const nivel = fondo - y * k;
  const fin = Math.min(433, finAgua + 55);
  return svg(etiqueta(240, 28, 'Sección de cuneta') +
    `<polygon points="${borde},${fondo} ${borde},${nivel} ${finAgua},${nivel}" fill="#9EDAF5"/>` +
    linea([[44, fondo - 53], [borde, fondo - 53], [borde, fondo],
      [fin, fondo - (fin - borde) * transversal]]) +
    linea([[borde, nivel], [finAgua, nivel]], AZUL) +
    etiqueta(70, nivel + 4, metros(y), 'end') +
    etiqueta(240, 224, `Ancho mojado ${metros(r.T)} · velocidad ${fmt(r.v)} m/s`));
}

function dimensionesSumidero(r) {
  const d = r.entrada;
  return {
    L: r.tipo === 'ventana' ? d.ventana : r.tipo === 'reja' ? d.longitudReja : Math.max(d.ventana, d.longitudReja),
    B: r.tipo === 'ventana' ? d.rebaje : d.anchoReja,
    H: d.muro,
  };
}

function geometriaSumidero(r) {
  const { L, B, H } = dimensionesSumidero(r);
  const material = { relleno: '#8DA3AD', opacidad: 0.68 };
  const fondo = extruir([[0, -H], [B, -H], [B, -H - 0.10], [0, -H - 0.10]], 0, L, material);
  const muro = extruir([[B, -H], [B + 0.10, -H], [B + 0.10, 0], [B, 0]], 0, L, material);
  const extremo = [[0, -H], [B, -H], [B, 0], [0, 0]];
  const cierre = extruir(extremo, -0.10, 0, material).concat(extruir(extremo, L, L + 0.10, material));
  const d = r.entrada;
  const frontal = r.tipo === 'reja' ? extruir([[-0.10, -H], [0, -H], [0, 0], [-0.10, 0]], 0, L, material)
    : extruir([[-0.10, -H], [0, -H], [0, -d.alturaVentana], [-0.10, -d.alturaVentana]], 0, L, material);
  const barras = [];
  if (r.tipo !== 'ventana') {
    const longitud = d.transversalBarras ? d.longitudReja : B;
    const cantidad = Math.min(180, Math.ceil(longitud / (d.separacionBarras + 0.01)));
    for (let i = 0; i <= cantidad; i++) {
      const p = longitud * i / cantidad;
      const perfil = d.transversalBarras ? [[0, 0], [B, 0], [B, -0.015], [0, -0.015]]
        : [[p, 0], [p + 0.01, 0], [p + 0.01, -0.015], [p, -0.015]];
      barras.push(...extruir(perfil, d.transversalBarras ? p : 0, d.transversalBarras ? p + 0.01 : d.longitudReja,
        { relleno: '#405866' }));
    }
  }
  return [...fondo, ...muro, ...cierre, ...frontal, ...barras];
}

const vista3dSumidero = (r, opciones) => escena(geometriaSumidero(r), {
  ...opciones, rotulos: [`Sumidero ${r.tipo} · altura de muros ${metros(r.entrada.muro)}`],
});

function plantaEspaciamiento(r) {
  const y = 136;
  return svg(etiqueta(240, 32, 'Espaciamiento de sumideros') +
    linea([[52, y], [428, y]]) + linea([[52, 196], [428, 196]], '#8496A0') +
    [110, 370].map((x) => `<rect x="${x - 8}" y="${y - 4}" width="16" height="12" fill="${AZUL}"/>` +
      linea([[x, 77], [x, y - 10]], '#8496A0', '3 3')).join('') +
    linea([[110, 77], [370, 77]]) + etiqueta(240, 69, metros(r.espaciamiento)) +
    etiqueta(240, 171, 'Dirección del flujo →') + etiqueta(240, 220, 'Planta de implantación · sin escala'));
}

function datosLaminaSumidero(r, meta = {}, escalaComun = false) {
  if (!r.ok) throw new RangeError('Corrige los datos antes de generar la lámina.');
  const { L, B, H } = dimensionesSumidero(r);
  const escala = elegirEscala(Math.max(25, L * 1000 / 90, B * 1000 / 60, (H + 0.1) * 1000 / 45));
  const k = 1000 / escala;
  const vistas = vistasEstructura(escala);
  const [, iso, longitudinal, transversal] = vistas;
  // La planta usa su propia escala para aprovechar el ancho de la lámina.
  const escalaPlanta = escalaComun ? escala : Math.ceil(Math.max(L * 1000 / 108, B * 1000 / 46));
  const kp = 1000 / escalaPlanta;
  const planta = grupo([-66, 41], escalaPlanta / 1000, `PLANTA 1:${escalaPlanta}`, 70);
  vistas[0] = planta;
  const rectangulo = (x, y) => [[-x, -y], [x, -y], [x, y], [-x, y], [-x, -y]];
  const lp = L * kp / 2, bp = B * kp / 2;
  const l = L * k / 2, b = B * k / 2, h = H * k / 2;
  planta.linea(rectangulo(lp, bp));
  planta.linea([[-lp - 2, 0], [lp + 2, 0]], FINO, [2, 1]);
  planta.linea([[0, -bp - 2], [0, bp + 2]], FINO, [2, 1]);
  planta.texto(-lp - 5, -0.7, 'A');
  planta.texto(lp + 2.5, 3, 'A', 1.8);
  planta.texto(4, -bp - 2, 'B');
  planta.texto(4, bp + 1, 'B');
  dimension(planta, [-lp, -bp - 9], [lp, -bp - 9], metros(L), false, 2.5);
  dimension(planta, [-bp, lp + 6], [bp, lp + 6], metros(B), true, 1.8);
  if (r.tipo !== 'ventana') {
    const d = r.entrada;
    const ancho = d.anchoReja * kp;
    const largo = d.longitudReja * kp;
    for (let i = 1; i < 8; i++) {
      planta.linea(d.transversalBarras ? [[-lp + i * largo / 8, -bp], [-lp + i * largo / 8, -bp + ancho]]
        : [[-lp, -bp + i * ancho / 8], [-lp + largo, -bp + i * ancho / 8]], FINO);
    }
  }
  if (r.tipo !== 'reja') planta.linea([[-lp, -bp], [-lp + r.entrada.ventana * kp, -bp]], AGUA);
  dibujarIsometria(iso, geometriaSumidero(r));
  const rasante = h - 5, fondo = -h - 5;
  for (const [corte, semi] of [[longitudinal, l], [transversal, b]]) {
    corte.linea([[-semi, rasante], [-semi, fondo], [semi, fondo], [semi, rasante]]);
    dimension(corte, [fondo, -45], [rasante, -45], metros(H), true, -4);
  }
  const d = r.entrada;
  const diametro = d.D * k;
  transversal.linea([[b, fondo], [b + 12, fondo - 12 * d.Sconexion]], AGUA);
  transversal.linea([[b, fondo + diametro], [b + 12, fondo + diametro - 12 * d.Sconexion]], AGUA);
  transversal.texto(0, fondo - 5, `Conexión Ø ${fmt(d.D * 1000, 0)} mm`);
  const eje = fondo + diametro / 2;
  const cota = b + 18;
  transversal.linea([[b, rasante], [cota + 1, rasante]], FINO);
  transversal.linea([[b + 12, eje - 12 * d.Sconexion], [cota + 1, eje]], FINO);
  dimension(transversal, [eje, cota], [rasante, cota], '', true);
  transversal.texto(cota + 12, (rasante + eje) / 2, `Eje a ${metros(H - d.D / 2)}`, 2, 90);
  transversal.texto(cota + 17, (rasante + eje) / 2, 'bajo rasante', 2, 90);

  const espesor = 0.10 * k;
  const ventana = r.tipo !== 'reja';
  const anchoVentana = ventana ? d.ventana * k : 0;
  const dintel = rasante + espesor + (r.tipo === 'combinado' ? d.alturaVentana * k : 0);
  if (ventana) {
    const arriba = r.tipo === 'combinado' ? dintel : rasante;
    const abajo = arriba - d.alturaVentana * k;
    const izquierda = -l, derecha = izquierda + anchoVentana;
    const jamba = Math.max(1.5, espesor / 2);
    const muro = [[izquierda - jamba, rasante], [izquierda - jamba, arriba + jamba],
      [derecha + jamba, arriba + jamba], [derecha + jamba, rasante]];
    longitudinal.linea([...muro, [derecha, rasante], [derecha, arriba], [izquierda, arriba],
      [izquierda, rasante]], undefined, undefined, '#CED4D9');
    longitudinal.linea([[izquierda, abajo], [derecha, abajo], [derecha, arriba],
      [izquierda, arriba], [izquierda, abajo]], AGUA);
    longitudinal.linea([[izquierda, arriba], [izquierda, arriba + 3], [-l - 3, arriba + 3]], FINO);
    longitudinal.texto(-l - 11, arriba + 2, 'Ventana', 2);
  }
  if (r.tipo !== 'ventana') {
    const largo = d.longitudReja * k;
    const paso = (d.separacionBarras + 0.01) * k;
    const cantidad = Math.min(180, Math.ceil(largo / paso));
    const barra = Math.max(0.35, 0.01 * k);
    const alto = Math.max(0.7, 0.015 * k);
    longitudinal.linea([[-l, rasante], [-l + largo, rasante]], AGUA);
    if (d.transversalBarras) {
      for (let i = 0; i < cantidad; i++) {
        const x = -l + i * largo / cantidad;
        longitudinal.linea([[x, rasante], [x + barra, rasante], [x + barra, rasante - alto], [x, rasante - alto], [x, rasante]], AGUA);
      }
    } else {
      longitudinal.linea([[-l, rasante - alto], [-l + largo, rasante - alto]], AGUA);
      const ancho = d.anchoReja * k;
      const barras = Math.min(180, Math.ceil(ancho / paso));
      for (let i = 0; i < barras; i++) {
        const x = -b + i * ancho / barras;
        transversal.linea([[x, rasante], [x + barra, rasante], [x + barra, rasante - alto],
          [x, rasante - alto], [x, rasante]], AGUA);
      }
    }
    longitudinal.linea([[l, rasante], [l + 3, rasante + 3], [l + 6, rasante + 3]], FINO);
    longitudinal.texto(l + 10, rasante + 2.3, 'Reja', 2);
  }
  return {
    titulo: 'SUMIDERO DE DRENAJE PLUVIAL', subtitulo: r.tipo.toUpperCase(), escala, grupos: vistas,
    figura: (P) => vistas.map((v) => render(v, P)).join(''),
    filas: [['Altura de muros', metros(H), true], ['Espaciamiento', metros(r.espaciamiento)],
      ['Captación admisible', `${fmt(r.captacion * 1000)} l/s`],
      ['Conexión', `Ø ${fmt(d.D * 1000, 0)} mm · ${fmt(d.Sconexion * 100)} %`],
      ['Longitud de conexión', metros(d.Lconexion)]],
    notas: [ROTULO, FUENTE, 'Espesores esquemáticos. Grosores de línea ISO 128.'],
    cajetin: { proyecto: meta.proyecto || PROYECTO_PLUVIAL, contenido: 'Sumidero pluvial', lamina: CODIGO_SUMIDERO,
      elaborado: meta.usuario, fecha: meta.fecha, ...datosRevision(meta) },
  };
}

const laminaSumideroHtml = (r, meta) => htmlEstructura(datosLaminaSumidero(r, meta));
// El cajetín y la auditoría DXF emplean una escala común en los viewports.
const dxfSumidero = (r, meta) => dxfEstructura(datosLaminaSumidero(r, meta, true));

module.exports = { PROYECTO_PLUVIAL, CODIGO_SUMIDERO, vistaPlantaPluvial, vistaPerfilPluvial, curvaIdfSvg,
  seccionCuneta, vista3dSumidero, plantaEspaciamiento, datosLaminaSumidero, laminaSumideroHtml, dxfSumidero };
