const { componerLamina, elegirEscala, laminaA3Html, ORIGEN_VISTAS } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { svgGrupo, escenaDatos, proyectarArmado, extruir, GIRO_Z_GRADOS } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension, render } = require('../../../frava-agua/src/draw/planosAgua');
const { empujeEfectivo, GW } = require('../calc/voladizo');
const { RAD } = require('../calc/empujes');
const { inicial } = require('../ui/datos');
const { OBRAS } = require('../ui/menu');
const { estado } = require('./documentoMuro');
const { revisarMuro } = require('./cuantiasMuro');
const { circulosDxf } = require('./planoArmado');
const { plantaArmada, datosArmado, dibujarArmado, ACERO } = require('./seccionArmada');
const { perfilTalud } = require('./planoTalud');
const { version } = require('../../app.json').expo;

const FINO = 'C-ANNO-DIMS', ISO = 'C-ANNO-ISOM', FALLA = 'C-TOPO-SLIP';
const fijo = x => num(x, 2);

function geometriaMuro(tipo, d) {
  if (tipo === 'gavion') {
    const a = (d.alfa ?? 6) * RAD, c = Math.cos(a), s = Math.sin(a);
    const girar = ([x, y]) => [x * c + y * s, y * c - x * s];
    let H = 0;
    const piezas = d.hiladas.map(({ ancho, alto, desfase: x = 0 }) => {
      const y = H;
      H += alto;
      return [[x, y], [x + ancho, y], [x + ancho, H], [x, H]].map(girar);
    });
    return { H, B: d.hiladas[0].ancho, piezas, borde: piezas.at(-1)[2] };
  }
  const { H, B, frente = 0, corona, puntera: p, espesorCorona: tc, espesorBase: tb, espesorZapata: z } = d;
  const x = tipo === 'gravedad' ? frente + corona : p + tb;
  const borde = [x, H];
  const puntos = tipo === 'gravedad' ? [[0, 0], [B, 0], borde, [frente, H]]
    : [[0, 0], [B, 0], [B, z], [x, z], borde, [x - tc, H], [p, z], [0, z]];
  if ((tipo === 'voladizo' || tipo === 'armado') && d.dentellonProfundidad) {
    const { dentellonX: a = p, dentellonAncho: w, dentellonProfundidad: D } = d;
    puntos.splice(1, 0, [a, 0], [a, -D], [a + w, -D], [a + w, 0]);
  }
  return { H, B, borde, piezas: [puntos.filter(([u, v], j) => !j || u !== puntos[j - 1][0] || v !== puntos[j - 1][1])] };
}

// Recorte de rectas de achurado por pares de intersecciones del polígono.
function achurar(v, borde, sentido) {
  const nivel = ([x, y]) => y - sentido * x;
  const limites = borde.map(nivel);
  for (let t = Math.min(...limites) + 2; t < Math.max(...limites); t += 5) {
    const cortes = [];
    borde.forEach((p, i) => {
      const q = borde[(i + 1) % borde.length];
      if ((nivel(p) > t) === (nivel(q) > t)) return;
      const f = (t - nivel(p)) / (nivel(q) - nivel(p));
      cortes.push(p.map((a, j) => a + f * (q[j] - a)));
    });
    cortes.sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < cortes.length; i += 2) {
      v.linea([cortes[i - 1], cortes[i]], 'C-CANL-HTCH');
      v.trazos.at(-1).contorno = '#B9AC94';
    }
  }
}

function sueloMuro(v, p, d, terreno, trasdos, mostrarFundacion) {
  const [a, b] = terreno.map(p);
  const pie = trasdos[0];
  const base = p(pie);
  achurar(v, [...trasdos.map(p), b, [b[0], base[1]]], 1);
  const izq = p([0, 0]);
  const inicio = [izq[0] - 5, izq[1]], fin = [b[0], base[1]];
  v.linea([inicio, izq, base, fin], 'C-TOPO-EXST');
  achurar(v, [inicio, izq, base, fin, [fin[0], base[1] - 5], [inicio[0], izq[1] - 5]], -1);
  const x = (a[0] + b[0]) / 2;
  v.texto(x, Math.max(a[1], b[1]) + 10, 'N.T. · Relleno' + (d.q ? ' · q = ' + fijo(d.q) + ' kPa' : ''));
  if (d.q) for (let i = 1; i <= 5; i++) {
    const u = a[0] + (b[0] - a[0]) * i / 6, z = a[1] + (b[1] - a[1]) * i / 6;
    v.linea([[u, z + 6], [u, z], [u - .8, z + 2], [u, z], [u + .8, z + 2]], FINO);
  }
  if (mostrarFundacion) v.texto(fin[0] - 6, base[1] - 11, 'Fundación');
}

function fraccionContacto(e, B) {
  return Math.min(1, 3 * (.5 - Math.abs(e) / B));
}

function diagramas(d, r) {
  const v = grupo([77, -54], .01, 'PRESIONES ESTÁTICAS', 70);
  v.ancho = 108;
  v.texto(0, 24, 'Sin escala · kPa');
  const { sigmaMax, sigmaMin, e } = r.estatico;
  if (r.agua) {
    const { Hv, Ka } = r, hw = d.nivelAgua;
    const q = z => Ka * (d.q ?? 0) + Ka * empujeEfectivo(d, Ka, Hv, z).tension;
    const suelo = z => [-49 + 17 * q(z) / q(0), -12 + 24 * z / Hv];
    v.linea([[-49, 12], suelo(Hv), suelo(hw), suelo(0), [-49, -12], [-49, 12]], FINO);
    const tope = suelo(hw)[1];
    v.linea([[-23, tope], [-7, -12], [-23, -12], [-23, tope]], 'C-CANL-AGUA');
    v.linea([[2, -12], [19, 12], [19, -12], [2, -12]], 'C-CANL-AGUA');
    const x = f => e >= 0 ? 29 + f * 20 : 49 - f * 20;
    const L = fraccionContacto(e, d.B);
    v.linea([[x(0),12],[x(0),-12],[x(L),12 - 24 * sigmaMin / sigmaMax],[x(L),12],[x(1),12]], FINO);
    for (let j = 1; j < 8; j++) {
      const f = j / 8, pt = suelo(Hv * f);
      v.linea([[-49, pt[1]], pt], FINO);
      v.linea([[-23, tope - f * (tope + 12)], [-23 + 16 * f, tope - f * (tope + 12)]], 'C-CANL-AGUA');
      v.linea([[2 + 17 * f, -12], [2 + 17 * f, -12 + 24 * f]], 'C-CANL-AGUA');
      v.linea([[x(L * f), 12], [x(L * f), -12 + 24 * f * (1 - sigmaMin / sigmaMax)]], FINO);
    }
    v.texto(-40, 16, fijo(q(Hv)));
    v.texto(39, 16, 'mín. ' + fijo(sigmaMin));
    for (const [u, nombre, valor] of [[-40, 'Suelo + q', q(0)], [-15, 'Agua', GW * hw],
      [10, 'Subpresión', GW * hw], [39, 'Contacto', sigmaMax]]) {
      v.texto(u, -19, fijo(valor));
      v.texto(u, -27, nombre);
    }
    return v;
  }
  const q0 = r.Ka * (d.q ?? 0), q1 = q0 + r.Ka * d.gamma * (r.Hv ?? d.H);
  const ancho = 24 * q0 / q1;
  const contacto = fraccionContacto(e, d.B);
  const x = f => e >= 0 ? 3 + f * 42 : 45 - f * 42;
  const y = 11 - 26 * sigmaMin / sigmaMax;
  v.linea([[-43, 12], [-43 + ancho, 12], [-19, -15], [-43, -15], [-43, 12]], FINO);
  v.linea([[3,11],[45,11]], FINO);
  v.linea([[x(0),11],[x(0),-15],[x(contacto),y],[x(contacto),11]], FINO);
  for (let i = 1; i < 7; i++) {
    const f = i / 7, z = 12 - 27 * f, u = x(contacto * f);
    v.linea([[-43,z],[-43 + ancho + (24 - ancho) * f,z]], FINO);
    v.linea([[u,11],[u,-15 + (y + 15) * f]], FINO);
  }
  v.texto(-30, 16, fijo(q0));
  v.texto(-30, -21, fijo(q1));
  v.texto(x(0), -21, fijo(sigmaMax));
  v.texto(x(1), -21, fijo(sigmaMin));
  v.texto(-30, -29, 'Empuje activo');
  v.texto(24, -29, 'Contacto en la base');
  return v;
}

function hiladas(d) {
  const H = d.hiladas.reduce((s, c) => s + c.alto, 0);
  const B = Math.max(...d.hiladas.map(c => c.ancho + (c.desfase ?? 0)));
  const e = elegirEscala(1000 * Math.max(H / 46, B / 52));
  const v = grupo([77, -54], e / 1000, 'HILADAS SIN GIRO', 70);
  v.ancho = 110;
  v.texto(0, 24, 'Escala 1:' + e + ' · Ancho × alto (m)');
  let y = -6 - H / (2 * v.factor);
  d.hiladas.forEach(({ ancho, alto, desfase = 0 }, i) => {
    const x = -47 + desfase / v.factor, u = x + ancho / v.factor, z = y + alto / v.factor;
    v.linea([[x,y],[u,y],[u,z],[x,z],[x,y]], FINO);
    v.linea([[u, (y + z) / 2], [9, (y + z) / 2]], FINO);
    v.texto(30, (y + z) / 2 - 1, 'H' + (i + 1) + ' · ' + fijo(ancho) + ' × ' + fijo(alto));
    y = z;
  });
  return v;
}

function perfilMuro(tipo, d, r, previa = false) {
  const { H, B, piezas, borde } = geometriaMuro(tipo, d);
  const gavion = tipo === 'gavion', armado = tipo === 'armado', voladizo = armado || tipo === 'voladizo';
  const pendiente = Math.tan((d.i ?? 0) * RAD);
  const fin = Math.max(B, borde[0]) + .4 * H;
  const terreno = [borde, [fin, borde[1] + (fin - borde[0]) * pendiente]];
  const trasdos = gavion ? piezas.flatMap(c => [c[1], c[2]]) : r.dentellon ?
    [[B, 0], [B, d.espesorZapata], [borde[0], d.espesorZapata], borde] : piezas[0].slice(1, voladizo ? 5 : 3);
  const datos = armado ? datosArmado(d, r) : datosEstabilidad(d, r, gavion, voladizo);
  return {
    H, piezas, terreno, trasdos, dentellon: r.dentellon && d, compacta: r.dentellon && !previa,
    agua: (r.agua || r.hidraulica) && d.nivelAgua, limites: [...piezas.flat(), ...terreno],
    ...datos,
    dibujar(v, p) {
      sueloMuro(v, p, d, terreno, trasdos, !armado || !r.dentellon);
      for (const pieza of piezas) {
        v.linea(pieza.map(p), 'C-CANL-HTCH', undefined, '#DDE3E7');
        v.linea(pieza.map(p), gavion ? 'C-WALL-GABN' : 'S-CONC');
      }
      if (r.agua || r.hidraulica) {
        const [finX, nivel] = p([fin, d.nivelAgua]);
        const inicio = p([d.nivelAgua <= d.espesorZapata ? B : borde[0], d.nivelAgua])[0];
        v.linea([[inicio, nivel], [finX + 5, nivel]], 'C-CANL-AGUA');
        v.linea([[finX, nivel], [finX - 2, nivel + 3], [finX + 2, nivel + 3], [finX, nivel]], 'C-CANL-AGUA');
        const fondo = p([B, 0])[1];
        v.linea([[finX, fondo], [finX + 6, fondo]], FINO);
        dimension(v, [fondo, finX + 5], [nivel, finX + 5], 'hw ' + fijo(d.nivelAgua), true, 4);
      }
      if (!armado) {
        // Con agua solo el primer momento del suelo y q fija la altura de Ea. En gravedad y gaviones
        // el trasdós de cálculo une el talón girado con la coronación.
        const eh = voladizo ? r.Ea * Math.cos((d.i ?? 0) * RAD) : r.Eh;
        const capas = r.agua && empujeEfectivo(d, r.Ka, r.Hv);
        const altura = capas ? (capas.P + r.Ka * (d.q ?? 0) * r.Hv ** 2 / 2) / r.Ea : r.estatico.Mv / eh;
        const [xt, yt] = trasdos[0];
        const u = voladizo ? B : xt - (altura - yt) / Math.tan(r.beta * RAD);
        const punta = p([u, altura]), [px, py] = punta;
        const m = voladizo ? pendiente : r.Ev / eh;
        const largo = Math.min(22 / Math.hypot(1, m), r.agua ? p([fin, 0])[0] - px - 2 : 69 - px);
        v.linea([[px + largo, py + largo * m], punta], FINO);
        v.linea([[px + 3, py + 3 * m + 1], punta, [px + 3, py + 3 * m - 1]], FINO);
        const bajoAgua = r.agua && p([B, d.nivelAgua])[1] - py - largo / 2 * m > 0;
        v.texto(px + largo / 2 - 2, py + largo / 2 * m + (bajoAgua ? -5 : 4), 'Ea');
      }
      if (gavion) {
        v.texto(0, -68, 'Base = ' + fijo(B) + ' m   ·   Altura sin girar = ' + fijo(H) + ' m');
        v.texto(0, -78, 'Inclinación α = ' + (d.alfa ?? 6) + '°');
        return;
      }
      const [x, y] = p([0, 0]), [b, h] = p([B, H]);
      const horizontal = (a, b, nivel, dy, valor) => {
        if (a === b) return;
        for (const u of [a, b]) v.linea([[u, nivel], [u, nivel + dy + Math.sign(dy)]], FINO);
        dimension(v, [a, nivel + dy], [b, nivel + dy], valor, false, dy > 0 ? 3 : -5);
      };
      for (const z of [y, h]) v.linea([[x - 9, z], [x, z]], FINO);
      dimension(v, [y, x - 8], [h, x - 8], fijo(H), true, -3);
      if (r.dentellon) {
        const { dentellonX: a = d.puntera, dentellonAncho: ancho, dentellonProfundidad: D } = d;
        const [iz, fondo] = p([a, -D]), der = p([a + ancho, 0])[0];
        v.linea([[x - 9, fondo], [iz, fondo]], FINO);
        dimension(v, [fondo, x - 8], [y, x - 8], fijo(D), true, -3);
        horizontal(x, iz, fondo, -6, '');
        horizontal(iz, der, fondo, -6, '');
        const margen = previa ? 16 : 7;
        v.texto(Math.min((x + iz) / 2, iz - margen), fondo - 11, 'x ' + fijo(a));
        v.texto(Math.max((iz + der) / 2, iz + margen), fondo - 11, 'w ' + fijo(ancho));
        horizontal(x, b, fondo, -16, fijo(B));
      } else horizontal(x, b, y, voladizo ? -18 : -8, fijo(B));
      const corona = voladizo ? d.espesorCorona : d.corona;
      horizontal(p([borde[0] - corona, H])[0], p(borde)[0], h, r.agua || r.hidraulica || r.dentellon ? 3 : 7, fijo(corona));
      if (!voladizo) return;
      const [u, z] = p([d.puntera, d.espesorZapata]), w = p(borde)[0];
      dimension(v, [y, b + 7], [z, b + 7], fijo(d.espesorZapata), true, previa ? 10 : 4);
      for (const t of [y, z]) v.linea([[b, t], [b + 8, t]], FINO);
      if (!previa && !r.dentellon) {
        for (const [a, fin] of [[x, u], [u, w], [w, b]]) horizontal(a, fin, y, -7, '');
        v.texto(u - x >= 10 ? (x + u) / 2 : x - 10, y - 12, fijo(d.puntera));
        v.texto((u + w) / 2, y - 12, fijo(d.espesorBase));
        v.texto(b - w >= 10 ? (b + w) / 2 : b + 10, y - 12, fijo(r.talon));
      }
      if (armado) return dibujarArmado(v, p, d, r);

    },
  };
}

function datosEstabilidad(d, r, gavion, voladizo) {
  const filas = [['Empuje activo Ea', fijo(r.Ea) + ' kN/m'], ['Ka', num(r.Ka)],
    ['Presión admisible', fijo(d.qadm) + ' kPa'], ['Inclinación del relleno', (d.i ?? 0) + '°'],
    ['Referencia', gavion ? 'MAN-4 / A13-7' : 'COR-024']];
  if (r.agua) filas.push(['Empuje del agua', fijo(r.agua.Ew) + ' kN/m'], ['Subpresión', fijo(r.agua.U) + ' kN/m']);
  if (r.dentellon) filas.push(['Dentellón · profundidad', fijo(d.dentellonProfundidad) + ' m'],
    ['Puntera / pantalla / talón', [d.puntera, d.espesorBase, r.talon].map(fijo).join(' / ') + ' m']);
  if (r.sismo) filas.push(['KAE', num(r.KAE)], ['Incremento sísmico', fijo(r.dEae) + ' kN/m'],
    ['Presión admisible con sismo', fijo(d.qadmSismo ?? d.qadm) + ' kPa']);
  if (gavion) {
    filas.push(['Peso unitario del gavión', fijo(r.gammaGavion) + ' kN/m³']);
    for (const j of r.juntas) filas.push(['Junta bajo hilada ' + j.hilada, estado(j.cumple)]);
  }
  const notas = ['Los mínimos de seguridad son criterios de proyecto. Presiones admisibles según el estudio geotécnico.'];
  if (voladizo) notas.push('Estabilidad exterior por metro de muro. No incluye diseño de armadura.');
  if (r.agua && r.sismo) notas.push('El sismo se verifica con el relleno drenado.');
  if (r.dentellon) notas.push('El pasivo requiere suelo permanente delante. ' +
    (d.activoDentellon === false ? 'Se excluye' : 'Se suma') + ' el activo tras el dentellón.');
  if (filas.length > 13) notas.push(filas.splice(13).map(f => f.join(' · ')).join(' / '));
  return { filas, notas };
}

function cuadroEstabilidad(tipo, entrada, { estatico, drenado, sismo }) {
  const d = { ...inicial[tipo], ...entrada };
  const v = grupo([198, tipo === 'gravedad' ? -24 : -45], .01, 'ESTABILIDAD EXTERIOR', 70);
  v.ancho = 104;
  v.tabla = true;
  const filas = [
    ['Comprobación', 'Estático', 'Sismo'],
    ['FS vuelco', fijo(estatico.FSv), fijo(sismo?.FSv)],
    ['FS deslizamiento', fijo(estatico.FSd), fijo(sismo?.FSd)],
    ['Presión máxima (kPa)', num(estatico.sigmaMax, 1), num(sismo?.sigmaMax, 1)],
    ['FS mín. vuelco', fijo(d.fsVuelco), fijo(d.fsVuelcoSismo)],
    ['FS mín. deslizamiento', fijo(d.fsDeslizamiento), fijo(d.fsDeslizamientoSismo)],
    ['Máximo |e|/B', num(d.excentricidad), num(d.excentricidadSismo)],
  ];
  const secos = drenado && ['Drenado', fijo(drenado.FSv), fijo(drenado.FSd), num(drenado.sigmaMax, 1), ...filas.slice(4).map(f => f[1])];
  filas.forEach(([nombre, valor, sis], i) => {
    const y = 16 - 7.5 * i;
    v.texto(drenado ? -30 : -24, y, nombre);
    v.texto(drenado ? -1 : sismo ? 12 : 25, y, valor);
    if (drenado) v.texto(19, y, secos[i]);
    if (sismo) v.texto(drenado ? 39 : 37, y, sis);
    v.linea([[-49, y - 2], [49, y - 2]], FINO);
  });
  return v;
}

function isometrica({ piezas, H, traza, terreno, trasdos, agua, dentellon }, acero, opciones) {
  const alto = traza || acero ? 178 : 102;
  const v = grupo([77, traza || acero ? 0 : 38], .01, 'VISTA ISOMÉTRICA', alto);
  v.ancho = 104;
  v.texto(0, alto / 2 - 11, 'Sin escala');
  const caras = piezas.flatMap(pieza => extruir(pieza, 0, H * .75, { relleno: traza ? '#D8BE98' : '#CED9E1' }));
  if (acero) return proyectarArmado(v, caras, acero, opciones);
  // En perfiles cóncavos la profundidad media de una tapa puede ocultar la
  // plataforma superior. Dibujar la tapa posterior antes de las caras laterales.
  if (traza) {
    caras.at(-1).orden = -1;
    caras.at(-2).orden = 1;
  }
  const lineas = traza ? [{ puntos3d: traza.map(([x, y]) => [0, x, y]), orden: 2 }] : [];
  if (opciones && traza) {
    // Dos bordes de la superficie cilíndrica y sus generatrices.
    lineas.push({ puntos3d: traza.map(([x, y]) => [.75 * H, x, y]), orden: 2 });
    for (const [x, y] of traza.filter((_, i) => i % 12 === 0)) {
      lineas.push({ puntos3d: [[0, x, y], [.75 * H, x, y]], orden: 2 });
    }
  } else if (opciones || agua) {
    const b = terreno[1], pie = trasdos[0];
    caras.push(...extruir([...trasdos, b, [b[0], pie[1]]], .48 * H, .75 * H, { relleno: '#E5D5B8' }));
  }
  if (agua) {
    const giro = (opciones?.giro ?? GIRO_Z_GRADOS) - GIRO_Z_GRADOS - 20;
    opciones = { ...opciones, giro };
    // La tapa cercana del relleno se ve desde el talón en la isométrica fija.
    if (giro === -20) caras.at(-2).orden = 1;
    const inicio = agua <= trasdos[1][1] ? trasdos[0][0] : terreno[0][0];
    const fin = terreno[1][0];
    lineas.push({ puntos3d: [[.48 * H, inicio, agua], [.48 * H, fin, agua], [.75 * H, fin, agua]],
      parte: 'nivel', orden: 2 });
  }
  const cotas = [];
  if (dentellon) {
    const { dentellonX: x = dentellon.puntera, dentellonAncho: w, dentellonProfundidad: D } = dentellon;
    cotas.push('x ' + fijo(x), 'w ' + fijo(w), 'D ' + fijo(D));
  }
  if (agua) cotas.push('hw ' + fijo(agua));
  if (cotas.length) v.texto(0, 5 - alto / 2, cotas.join('   ·   ') + ' m');
  const escena = escenaDatos(caras, { ancho: 104, alto: alto - (cotas.length ? 25 : 16), margen: 4, lineas, ...opciones });
  for (const { puntos, relleno, parte } of escena.poligonos) {
    const pts = puntos.map(([x, y]) => [x - 52, alto / 2 - 16 - y]);
    if (parte === 'nivel') v.linea(pts, 'C-CANL-AGUA');
    else if (relleno) {
      v.linea(pts, ISO, undefined, relleno);
      v.linea([...pts, pts[0]], ISO);
    } else {
      v.linea(pts, ISO);
      v.trazos.at(-1).contorno = '#C02020';
    }
  }
  return v;
}

function seccion(perfil) {
  const xs = perfil.limites.map(p => p[0]), ys = perfil.limites.map(p => p[1]);
  const ancho = Math.max(...xs) - Math.min(...xs), alto = Math.max(...ys) - Math.min(...ys);
  const escala = elegirEscala(1000 * Math.max(ancho / (perfil.agua ? 104 : 116), alto / (perfil.compacta ? (perfil.armado ? 56 : 60) : 106)));
  const v = grupo([-55, 0], escala / 1000, 'SECCIÓN', 178);
  v.ancho = 148;
  v.texto(0, perfil.arco ? -78 : 77, 'Escala 1:' + escala);
  const cx = Math.min(...xs) + ancho / 2, cy = Math.min(...ys) + alto / 2;
  const p = ([x, y]) => [(x - cx) / v.factor - (perfil.armado ? 2 : 0), (y - cy) / v.factor + (perfil.compacta ? (perfil.armado ? 19 : 31) : 0)];
  v.origen = p([0, 0]);
  perfil.dibujar(v, p);
  if (perfil.arco) {
    // Los dos factores de seguridad se leen una sola vez, en el cuadro.
    v.rotulos = v.rotulos.filter(t => !/^FS( mínimo)? = /.test(t.valor));
    for (const fila of perfil.filas) {
      if (fila[0] === 'FS de Bishop') fila[1] = 'FS = ' + fila[1];
      if (fila[0] === 'FS mínimo') {
        fila[0] = 'Criterio';
        fila[1] = 'FS mínimo = ' + fila[1];
      }
    }
    const { xc, yc, R } = perfil.arco;
    const [x, y] = p([xc, yc]);
    const [a, b] = p(perfil.traza[Math.floor(perfil.traza.length / 2)]);
    const radio = v.rotulos.find(t => t.valor.startsWith('R = '));
    radio.valor = 'R = ' + fijo(R) + ' m';
    radio.p = [v.centro[0] + x + (a - x) * .35 - 14, y + (b - y) * .35];
    const altura = v.rotulos.find(t => t.giro === 90);
    altura.valor = 'H = ' + fijo(perfil.H) + ' m';
  }
  v.linea(perfil.terreno.map(p), 'C-TOPO-EXST');
  return v;
}

function figura(v, P) {
  const dibujo = v.trazos.filter(t => t.capa !== FINO).map(({ capa, puntos, relleno, contorno, radio }) => {
    if (radio) {
      const [x, y] = P(...puntos[0]);
      return `<circle cx="${x}" cy="${y}" r="${radio}" fill="none" stroke="#B52323" stroke-width=".35"/>`;
    }
    const pts = puntos.map(p => P(...p).join(',')).join(' ');
    if (relleno) return `<polygon points="${pts}" fill="${relleno}"/>`;
    const corte = capa === 'S-CONC' || capa === 'C-WALL-GABN';
    const grosor = corte ? .7 : capa === FALLA || capa === ACERO ? .35 : capa === ISO || capa === 'C-CANL-HTCH' ? .13 : .18;
    const color = capa === FALLA ? '#C02020' : capa === ACERO ? '#B52323' : contorno ?? '#0E1B26';
    return `<${corte ? 'polygon' : 'polyline'} points="${pts}" fill="none" stroke="${color}" stroke-width="${grosor}"/>`;
  });
  return dibujo.join('') + render({ ...v, trazos: v.trazos.filter(t => t.capa === FINO) }, P);
}

// Proyección horizontal del mismo tramo representativo de la isométrica.
function plantaMuro({ piezas, H, terreno, dentellon }, lamina = false) {
  if (dentellon) {
    const { B, dentellonX: a = dentellon.puntera, dentellonAncho: w } = dentellon;
    const escala = elegirEscala(1000 * Math.max(B / 92, .75 * H / 25));
    const v = grupo(lamina ? [-55, -54] : [0, 0], escala / 1000, 'PLANTA', 54);
    v.ancho = 130;
    const k = 1 / v.factor, X = x => (x - B / 2) * k, h = .75 * H * k / 2;
    v.texto(0, 16, 'Escala 1:' + escala + ' · Dentellón oculto');
    v.linea([[X(0), -h], [X(B), -h], [X(B), h], [X(0), h], [X(0), -h]], FINO);
    const borde = terreno[0][0];
    for (const x of [borde - dentellon.espesorCorona, borde]) v.linea([[X(x), -h], [X(x), h]], FINO);
    for (const x of [a, a + w]) v.linea([[X(x), -h], [X(x), h]], FINO, [2, 1]);
    v.texto(0, -20, 'x = ' + fijo(a) + ' m   ·   w = ' + fijo(w) + ' m   ·   D = ' + fijo(dentellon.dentellonProfundidad) + ' m');
    return v;
  }
  const v = grupo([0, 0], 1, 'PLANTA', 120);
  const k = 100 / Math.max(terreno[1][0], .75 * H);
  const largo = .75 * H * k;
  function franja(a, b, y, color) {
    const puntos = [[a * k, y], [b * k, y], [b * k, largo], [a * k, largo]];
    v.linea(puntos, 'C-CANL-HTCH', undefined, color);
    v.linea(puntos, 'S-CONC');
  }
  for (const pieza of piezas) {
    const xs = pieza.map(p => p[0]);
    franja(Math.min(...xs), Math.max(...xs), 0, '#E2E9EC');
    const cima = pieza.length === 4 ? pieza.slice(2) : pieza.filter(p => p[1] === H);
    franja(cima.at(-1)[0], cima[0][0], 0, '#A8BDCA');
  }
  franja(terreno[0][0], terreno[1][0], .48 * H * k, '#E5D5B8');
  v.texto(terreno[1][0] * k / 2, largo + 5, 'Tramo de ' + fijo(.75 * H) + ' m');
  dimension(v, [0, -6], [piezas[0][1][0] * k, -6], fijo(piezas[0][1][0]) + ' m', false, -5);
  return v;
}

function vistaMuro(tipo, caso, vista, opciones = {}) {
  if (!caso?.ok) return '';
  const { entrada: d, resultado: r } = caso;
  const talud = tipo === 'talud' || tipo === 'circulo';
  if (vista === 'presiones' && r.agua) return svgGrupo(diagramas(d, r), figura);
  const perfil = (talud ? perfilTalud : perfilMuro)(tipo, d, r, true);
  if (vista === 'planta' && talud) return '';
  const corte = vista === 'perfil' || perfil.armado ? seccion(perfil) : null;
  if (vista === '3d') return svgGrupo(isometrica(perfil, corte?.acero, opciones), figura);
  if (vista === 'planta') return svgGrupo(perfil.armado ? plantaArmada(d, corte.acero) : plantaMuro(perfil), figura);
  // Las llamadas extensas del plano se abrevian en el panel de teléfono.
  for (const t of corte.rotulos) {
    if (/^(Pantalla|Horizontal|Talón|Temperatura)/.test(t.valor) || (r.dentellon && /^Cara frontal/.test(t.valor))) t.p[0] += 13;
    if (r.dentellon && /^Puntera/.test(t.valor)) t.p[0] -= 10;
    t.valor = t.valor.replace(/^N.T. · Relleno.*/, 'Relleno').replace('Altura sin girar', 'H')
      .replace(/ · (cara|dos capas|una capa).*/, '').replace('Pantalla ', 'Vert. ').replace('Horizontal ', 'H. ').replace('Temperatura ', 'Temp. ');
  }
  if (r.estatico && !r.agua) {
    const { sigmaMax, sigmaMin, e } = r.estatico;
    const B = d.B ?? d.hiladas[0].ancho;
    const [x, y] = corte.origen;
    const ancho = B / corte.factor;
    const base = y - (r.dentellon ? d.dentellonProfundidad / corte.factor : 0) - (d.hiladas ? 14 + Math.abs(perfil.piezas[0][1][1]) / corte.factor : 33);
    const X = f => x + ancho * (e >= 0 ? f : 1 - f);
    const fin = X(fraccionContacto(e, B));
    corte.linea([[x, base], [x + ancho, base]], FINO);
    const presion = [[X(0), base], [X(0), base - 10], [fin, base - 10 * sigmaMin / sigmaMax], [fin, base]];
    corte.linea(presion, 'C-CANL-HTCH', undefined, '#D8EAF6');
    corte.linea(presion, FINO);
    corte.texto(x + ancho / 2, base - 17, 'σ · ' + [sigmaMax, sigmaMin].map(q => num(q, 1)).join(' / ') + ' kPa');
  }
  corte.rotulos = corte.rotulos.filter(t => !/^(Fundación|Inclinación α)/.test(t.valor));
  return svgGrupo(corte, figura);
}

function datosPlanoMuro(tipo, caso, meta = {}) {
  const { entrada, resultado, ok } = tipo === 'armado' ? revisarMuro(caso) : caso;
  if (!ok) throw new Error('Corrige los datos antes de generar la lámina.');
  const talud = tipo === 'talud' || tipo === 'circulo';
  const perfil = (talud ? perfilTalud : perfilMuro)(tipo, entrada, resultado);
  const corte = seccion(perfil);
  const grupos = [corte, isometrica(perfil, corte.acero)];
  if (perfil.dentellon && !perfil.armado) grupos.push(plantaMuro(perfil, true));
  if (talud) grupos.push(perfil.detalle());
  if (tipo === 'gavion') grupos.push(hiladas(entrada));
  if (tipo === 'voladizo' || tipo === 'gravedad') grupos.push(diagramas(entrada, resultado));
  if (perfil.armado) {
    const planta = plantaArmada(entrada, corte.acero);
    perfil.anotar(corte, planta);
    grupos.push(planta);
  }
  if (!talud) grupos[0].texto(0, -85, 'Veredicto global · ' + estado(resultado.cumple), 2.6);
  if (!talud && !perfil.armado) grupos.push(cuadroEstabilidad(tipo, entrada, resultado));
  const obra = talud ? 'talud' : tipo;
  const titulo = OBRAS.find(o => o.id === obra).titulo.toUpperCase();
  const subtitulo = talud ? (tipo === 'circulo' ? 'Círculo indicado' : 'Círculo crítico')
    : perfil.armado ? 'Sección y armado' : 'Sección y estabilidad';
  const lamina = componerLamina({
    titulo, subtitulo, grupos, escala: 'S/E', arco: perfil.arco,
    filas: [['Veredicto global', estado(resultado.cumple), true], ...(perfil.planilla ? [] : perfil.filas)],
    notas: ['Cotas en metros. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).', ...perfil.notas],
    cajetin: { proyecto: meta.proyecto || 'Contención y taludes', contenido: subtitulo, elaborado: meta.usuario,
      fecha: meta.fecha, lamina: { voladizo: 'MV-01', armado: 'MV-02', gravedad: 'MG-01', gavion: 'GA-01', talud: 'TA-01' }[obra],
      ...datosRevision({ ...meta, version }) },
  }, figura);
  if (perfil.planilla) {
    const { textos, lineas } = lamina.complemento;
    textos.push({ p: [292, 43], valor: 'PLANILLA DE ACEROS POR METRO', h: 3.5, alineacion: 0 });
    const cab = ['Posición', 'Ø mm', 's cm', 'Barras/m', 'L (m)', 'kg/m'];
    [cab, ...perfil.planilla].forEach((fila, i) => {
      const y = 48 + i * (perfil.dentellon ? 4.5 : 5);
      fila.forEach((valor, j) => {
        if (valor !== '') textos.push({ p: [(perfil.dentellon ? [292, 337, 350, 369, 386, 404] : [292, 333, 347, 368, 386, 404])[j], y],
          valor: String(valor), h: 2.5, alineacion: j ? 2 : 0 });
      });
      lineas.push([[290, y + 2], [406, y + 2]]);
    });
  }
  return lamina;
}

function personalizar(texto) {
  return texto.replaceAll('FRAVA Canal v', 'FRAVA Muro v')
    .replace('CUADRO DE DATOS HIDRÁULICOS', 'CUADRO DE DATOS DE DISEÑO')
    .replace('>S/E<', '>Indicadas<').replace('\nS/E\n', '\nIndicadas\n');
}

function planoMuroHtml(...args) {
  return personalizar(laminaA3Html(datosPlanoMuro(...args)).html);
}

function planoMuroDxf(...args) {
  const datos = datosPlanoMuro(...args);
  // El escritor sitúa la primera ventana en [ancho/2, 0]. Desplazar sus
  // trazos y el centro de vista por igual para conservar el origen de la obra.
  const [v, ...otras] = datos.grupos;
  const dx = v.ancho / 2 + v.origen[0], dy = v.origen[1];
  const mover = ([x, y]) => [x - dx, y - dy];
  const corte = { ...v, trazos: v.trazos.map(t => ({ ...t, puntos: t.puntos.map(mover) })),
    rotulos: v.rotulos.map(t => ({ ...t, p: mover(t.p) })) };
  if (datos.arco) {
    // El veredicto y los FS se sitúan en sus celdas también en el modelo DXF.
    const x = 404 - ORIGEN_VISTAS[0], y = ORIGEN_VISTAS[1] - 36;
    const rotulos = [];
    datos.filas.forEach(([nombre, valor, destacado], i) => {
      if (i && nombre !== 'FS de Bishop' && nombre !== 'Criterio') return;
      rotulos.push({ p: [x, y - i * 6.2], valor, capa: 'C-ANNO-TEXT', h: 2.5, alineacion: 2, negrita: true });
      datos.filas[i] = [nombre, '', destacado];
    });
    otras.push({ tabla: true, centro: [x - 18, y - 9], ancho: 40, alto: 28, trazos: [], rotulos });
  }
  const { dxf } = dxfLaminaComun({ ...datos, grupos: [corte, ...otras] });
  const [cx, cy] = v.origen.map(x => -x * v.factor);
  return personalizar(circulosDxf(dxf, corte))
    .replace(/ 69\n2\n 12\n[^\n]+\n 22\n0\n/, ` 69\n2\n 12\n${cx}\n 22\n${cy}\n`)
    .replace(/(  8\n(?:S-CONC|C-WALL-GABN)\n100\nAcDbPolyline\n 90\n\d+\n 70\n)0\n/g, (_, cab) => cab + '1\n')
    .replace(/^LWPOLYLINE\n(  5\n[^\n]+\n330\n[^\n]+\n100\nAcDbEntity\n  8\nC-TOPO-SLIP\n)[\s\S]*?(?=^  0\n)/m,
      (_, cab) => {
        const { xc, yc, R, inicio, fin } = datos.arco;
        return `ARC\n${cab}100\nAcDbCircle\n 10\n${xc}\n 20\n${yc}\n 30\n0\n 40\n${R}\n100\nAcDbArc\n 50\n${inicio}\n 51\n${fin}\n`;
      });
}

module.exports = { vistaMuro, fraccionContacto, datosPlanoMuro, planoMuroHtml, planoMuroDxf };
