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

// Mismo fondo gris de la CRP, con líneas de sección visibles en SVG y DXF.
function seccionRayada(vista, puntos) {
  vista.linea(puntos, 'C-CANL-SECT', undefined, '#CED4D9');
  const contorno = [...puntos, puntos[0]];
  const diagonales = puntos.map(([x, y]) => y - x);
  for (let d = Math.ceil(Math.min(...diagonales) / 3) * 3; d < Math.max(...diagonales); d += 3) {
    const cortes = [];
    for (const [i, b] of contorno.slice(1).entries()) {
      const a = contorno[i];
      const desde = diagonales[i], hasta = b[1] - b[0];
      if (d < Math.min(desde, hasta) || d >= Math.max(desde, hasta)) continue;
      cortes.push(a[0] + (b[0] - a[0]) * (d - desde) / (hasta - desde));
    }
    cortes.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cortes.length; i += 2) {
      const [a, b] = cortes.slice(i, i + 2);
      if (b > a) vista.linea([[a, a + d], [b, b + d]], FINO);
    }
  }
  vista.linea(contorno);
}

function datosLaminaCamara(r, meta = {}, id) {
  const camara = elegirCamara(r, id);
  if (!r.ok || !camara) throw new RangeError('Calcula el colector antes de generar la lámina.');
  const { terreno, fondo, profundidad } = camara;
  const entradas = r.tramos.filter((t) => t.b === camara.id);
  const salida = r.tramos.find((t) => t.a === camara.id);
  const altoCorte = 84;
  const minimo = Math.max(30, (profundidad + 0.30) * 1000 / (altoCorte - 14), 1600 / 48);
  const escala = [40, 50].find((opcion) => opcion >= minimo) ?? elegirEscala(minimo);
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
  const espesor = 0.20 * k;
  const espesorTubo = 0.02;
  const interiorSalida = (0.6 - 0.08) * k;
  const tubos = [
    { tramo: entradas[0], signo: -1, clave: 'fondoB', nombre: 'Entrada' },
    { tramo: salida, signo: 1, clave: 'fondoA', nombre: 'Salida' },
  ];
  const pie = y(fondo), rasante = y(terreno);
  const pared = (nivel) => nivel <= hombro ? muro :
    muro + (boca - muro) * (nivel - hombro) / (rasante - hombro);
  for (const vista of [longitudinal, transversal]) {
    for (const { signo, tramo, clave } of tubos) {
      const macizo = (desde, hasta) => {
        if (hasta <= desde) return;
        const niveles = [desde, ...(desde < hombro && hombro < hasta ? [hombro] : []), hasta];
        seccionRayada(vista, [
          ...niveles.map((nivel) => [signo * pared(nivel), nivel]),
          ...niveles.reverse().map((nivel) => [signo * (pared(nivel) + espesor), nivel]),
        ]);
      };
      if (vista === longitudinal && tramo) {
        const diametroHueco = tramo.D + (signo > 0 ? 2 * espesorTubo : 0);
        macizo(pie, Math.min(rasante, y(tramo[clave])));
        macizo(Math.max(pie, y(tramo[clave] + diametroHueco)), rasante);
      } else macizo(pie, rasante);
    }
    seccionRayada(vista, [[-muro - espesor, pie], [muro + espesor, pie],
      [muro + espesor, pie - espesor], [-muro - espesor, pie - espesor]]);
    seccionRayada(vista, [[-boca, rasante], [boca, rasante],
      [boca, rasante + 0.10 * k], [-boca, rasante + 0.10 * k]]);
    vista.linea([[boca, rasante + 0.10 * k], [23, rasante + 0.10 * k]], FINO);
    vista.texto(23, rasante - 2, 'Tapa', 2);
    vista.linea([[-boca - espesor, rasante], [-29, rasante]], FINO);
    vista.texto(-34, rasante + 2, 'Cono', 2);
    vista.texto(0, pie - espesor - 4, 'Losa de fondo', 2);
  }
  dimension(transversal, [pie, muro + espesor + 15], [rasante, muro + espesor + 15],
    metros(profundidad), true, 4);

  const canaleta = [];
  for (const { tramo, signo, clave, nombre } of tubos) {
    if (!tramo) continue;
    const nivel = tramo[clave];
    for (const borde of [nivel, nivel + tramo.D]) {
      const altura = y(borde);
      const cara = pared(Math.min(rasante, altura));
      const puntos = signo < 0 ? [[-42, altura], [-cara, altura]]
        : [[interiorSalida, altura], [cara + espesor + 0.8 * k, altura]];
      longitudinal.linea(puntos, TUBO);
    }
    const caida = camara.caidas.find((c) => c.tramo === tramo.id)?.caida ?? 0;
    let inicioCanaleta = signo < 0 ? -pared(Math.min(rasante, y(nivel))) : interiorSalida;
    let fondoCanaleta = y(nivel);
    if (signo < 0 && caida > 0) {
      const x = -muro * 0.55;
      const fin = y(nivel - caida);
      const trazarCaida = (cota, vertical) => {
        const altura = y(cota);
        longitudinal.linea([[-pared(Math.min(rasante, altura)), altura], [vertical, altura], [vertical, fin]], TUBO);
      };
      trazarCaida(nivel, x);
      trazarCaida(nivel + tramo.D, x + tramo.D * k);
      inicioCanaleta = x + tramo.D * k;
      fondoCanaleta = fin;
      const llamada = (fin + y(nivel)) / 2;
      longitudinal.linea([[-47, llamada], [x, llamada]], FINO);
      longitudinal.texto(-34, llamada + 2, `Caída ${metros(caida)}`, 2);
    }
    canaleta.push({ x: inicioCanaleta, fondo: fondoCanaleta, radio: tramo.D * k / 2 });
    longitudinal.texto(signo < 0 ? -34 : 44, signo < 0 ? y(nivel + tramo.D) + 3 : pie - 4,
      `${nombre} Ø ${fmt(tramo.D * 1000, 0)} mm`, 2);
  }

  if (canaleta.length) {
    const radio = canaleta.at(-1).radio;
    canaleta.splice(entradas.length ? 1 : 0, 0, { x: 0, fondo: pie, radio });
    longitudinal.linea(canaleta.map(({ x, fondo }) => [x, fondo]));
    longitudinal.linea(canaleta.map(({ x, fondo, radio }) => [x, fondo + radio]));
    transversal.linea(Array.from({ length: 25 }, (_, i) => {
      const angulo = i * Math.PI / 24;
      return [radio * Math.cos(angulo), pie + radio * (1 - Math.sin(angulo))];
    }));
  }

  const niveles = [{ nivel: terreno, rotulo: `Terreno ${metros(terreno)}` }];
  if (entradas[0]) niveles.push({ nivel: entradas[0].fondoB, rotulo: `Entrada ${metros(entradas[0].fondoB)}` });
  const coincide = salida && metros(salida.fondoA) === metros(fondo);
  if (salida && !coincide) niveles.push({ nivel: salida.fondoA, rotulo: `Salida ${metros(salida.fondoA)}` });
  niveles.push({ nivel: fondo, rotulo: `Fondo${coincide ? ' = salida' : ''} ${metros(fondo)}` });
  niveles.sort((a, b) => a.nivel - b.nivel);
  const columna = 31;
  longitudinal.linea([[columna, pie], [columna, rasante]], FINO);
  let filaAnterior = -Infinity;
  for (const { nivel, rotulo } of niveles) {
    const cota = y(nivel);
    const fila = Math.max(cota, filaAnterior + 6);
    longitudinal.linea([[columna - 1.5, cota], [columna + 1.5, cota]], FINO);
    longitudinal.linea([[columna + 1.5, cota], [columna + 2, fila], [61, fila]], FINO);
    longitudinal.texto(48, fila + 2, rotulo, 1.8);
    filaAnterior = fila;
  }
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
  vistasEstructura, dibujarIsometria, htmlEstructura, dxfEstructura, seccionRayada };
