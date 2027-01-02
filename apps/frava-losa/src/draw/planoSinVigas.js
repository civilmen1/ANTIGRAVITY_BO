const { enCm, num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { grupo, dimension } = require('../../../frava-agua/src/draw/planosAgua');
const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { extruir, proyectarArmado } = require('../../../frava-canal/src/draw/vista3d');

const { despieceEstribos, recorrerBrazos, rotuloEstribo } = require('./estribosLosa');
const { lineaExterior } = require('../calc/estribosSinVigas');

const hormigon = 'S-CONC', cota = 'C-ANNO-DIMS';
const metros = x => numeroVisible(x);
const punto = (i, u, v) => i ? [v, u] : [u, v];

// Dividir primero el hueco con mayor separación resultante. En un eje
// compartido también se reservan las posiciones del panel simétrico.
function posicionesExtra(inicio, fin, existentes, cantidad) {
  const limites = [inicio, ...existentes.filter(u => u > inicio && u < fin), fin].sort((a, b) => a - b);
  const huecos = limites.slice(1).map((b, k) => ({ a: limites[k], luz: b - limites[k], n: 0 }));
  const paso = h => h.luz / (h.n + 2);
  for (let k = 0; k < cantidad; k++) {
    const mejor = huecos.reduce((a, b) => paso(a) >= paso(b) ? a : b);
    mejor.n++;
  }
  return huecos.flatMap(({ a, luz, n }) => Array.from({ length: n }, (_, k) => a + luz * (k + 1) / (n + 1)));
}

// Ejes en 0 y l. Se contabiliza el negativo completo a ambos lados de un apoyo interior.
// Las dos medias franjas de columna se reparten en los extremos del ancho del panel.
function armadoSinVigas({ entrada: d, resultado: r }) {
  const barras = [], apoyos = [];
  const { diametro } = d;
  const recubrimiento = r.estribos?.recubrimientoBarras ?? d.recubrimiento;
  const rec = (recubrimiento + diametro / 2) / 1000;
  const [a, b] = r.direcciones;
  for (const x of [0, a.l]) for (const y of [0, b.l]) {
    const xy = [x, y];
    const columna = r.columnas.find(c => r.direcciones.every((e, i) =>
      c.libres.includes(i) === (e.extremo && xy[i] === 0)));
    const apoyo = { xy, columna };
    if (r.abaco) apoyo.limites = r.direcciones.map(({ lAbaco, c }, i) =>
      [xy[i] - (columna.libres.includes(i) ? c / 2000 : lAbaco / 2), xy[i] + lAbaco / 2]);
    apoyos.push(apoyo);
  }
  const uso = c => Math.max(c.uso, c.bordeAbaco ? uso(c.bordeAbaco) : 0, c.transferencias.some(t => t.modo === 'flexion') ? c.Vu / c.limite : 0);
  const critico = apoyos.reduce((a, b) => uso(a.columna) >= uso(b.columna) ? a : b);
  for (const [i, e] of r.direcciones.entries()) {
    const j = 1 - i, t = r.direcciones[j], { l, lt, extremo, longitudes: L } = e;
    const cara = e.c / 2000, mitad = e.franjas.columna.ancho / 2000;
    const z = (e.d - d.h / 2) / 1000;
    const inferior = extremo ? cara - L.entrega : 0;
    // Las superiores de borde llegan al exterior de la losa y bajan con su gancho (C.13.3.4).
    const inicioBorde = (recubrimiento - e.c / 2) / 1000;
    const { gancho } = e;
    const doblar = (fin, u) => {
      const db = diametro / 1000, x = inicioBorde + db / 2, bajo = z - (gancho.alto - diametro) / 1000;
      const bajada = [punto(i, x, u).concat(z), punto(i, x, u).concat(gancho.angulo === 90 ? bajo : z - 7 * db)];
      if (gancho.angulo === 180) bajada.push(punto(i, x + (4 * diametro + gancho.extension) / 1000, u).concat(z - 7 * db));
      return [...bajada.reverse(), [...punto(i, fin, u), z]];
    };
    function agregar(nombre, inicio, fin, u, superior, s, apoyo) {
      const borde = superior && nombre.endsWith(' ext');
      const posicion = (i + 1) + ' ' + nombre + (s ? ' c/' + enCm(s) + ' cm' : '');
      let fila = barras.find(f => f.posicion === posicion);
      if (!fila) {
        fila = { posicion, i, superior, s, cantidad: 0, gancho: borde ? gancho : null,
          longitud: fin - inicio + (borde ? gancho.longitud / 1000 : 0), piezas: [] };
        barras.push(fila);
      }
      const puntos = [inicio, fin].map(x => [...punto(i, x, u), superior ? z : -z]);
      fila.piezas.push({ puntos, trazo: borde ? doblar(fin, u) : puntos, apoyo });
      fila.cantidad++;
    }
    for (const [clave, f] of Object.entries(e.franjas)) {
      const col = clave === 'columna';
      const distribuir = (armado, superior, colocar) => {
        if (!armado?.s) return;
        const { barras: n, s } = armado;
        if (!col) {
          for (let k = 0; k < n; k++) colocar(mitad + (k + .5) * (lt - 2 * mitad) / n, k);
          return;
        }
        let indice = 0;
        for (const lado of [0, 1]) {
          const margen = !lado && t.extremo ? t.c / 2000 : 0;
          const inicio = margen ? rec - margen : rec;
          const paso = s / 1000;
          const fin = mitad - paso / 2;
          const segunda = Math.min(inicio + paso, t.c / 2000 - rec);
          // Reservar dos inferiores de integridad y cerrar el resto hasta la media franja.
          const fijo = superior ? inicio : segunda;
          const intervalos = Math.max(0, Math.ceil((fin - fijo) / paso - 1e-9));
          const repartir = u => colocar(lado ? lt - u : u, indice++);
          if (!superior) repartir(inicio);
          for (let k = 0; k <= intervalos; k++) {
            repartir(fijo + k * (fin - fijo) / (intervalos || 1));
          }
        }
      };
      distribuir(f.positivo, false, (u, k) => {
        const corta = !col && k % 2;
        agregar(col ? 'Col inf' : corta ? 'Central rec' : 'Central inf',
          corta && !extremo ? L.retiro : inferior, corta ? l - L.retiro : l, u, false, f.positivo.s);
      });
      for (const x of [0, l]) {
        const borde = !x && extremo;
        const armado = borde ? f.negExterior : f.negInterior;
        distribuir(armado, true, (u, k) => {
          const largo = col ? k % 2 ? L.corta : L.larga : L.central;
          const marca = (col ? k % 2 ? 'Col 20%' : r.abaco?.califica ? 'Col 33%' : 'Col 30%' : 'Central 22%') + (borde ? ' ext' : ' int');
          agregar(marca, borde ? inicioBorde : x - cara - largo, x + cara + largo, u, true, armado.s);
        });
      }
    }
    for (const apoyo of apoyos) {
      const { columna, xy } = apoyo, x = xy[i];
      const tr = columna.transferencias.find(t => t.direccion === i + 1);
      const borde = columna.libres.includes(i);
      const ancho = tr.ancho / 1000;
      const origen = columna.libres.includes(j) ? -t.c / 2000 : xy[j] - ancho / 2;
      if (!tr.barrasExtra) continue;
      const existentes = barras.filter(f => f.i === i && f.superior && f.s)
        .flatMap(f => f.piezas).filter(({ puntos: [a, b] }) => borde ? a[i] === inicioBorde : a[i] < x && x < b[i])
        .flatMap(({ puntos: [a] }) => columna.libres.includes(j) ? [a[j]] : [a[j], 2 * xy[j] - a[j]]);
      for (const u of posicionesExtra(origen, origen + ancho, existentes, tr.barrasExtra)) {
        agregar('Extra ' + (borde ? 'ext' : 'int'), borde ? inicioBorde : x - cara - L.larga,
          x + cara + L.larga, u, true, null, apoyo);
      }
    }
  }
  return { d, r, barras, diametro, apoyos, critico, refuerzo: despieceEstribos(d, apoyos) };
}

function vista(centro, ancho, alto, titulo, minimo) {
  const escala = elegirEscala(minimo);
  const v = grupo(centro, escala / 1000, titulo, alto);
  v.ancho = ancho;
  v.texto(0, alto / 2 - 10, 'Escala 1:' + escala);
  return v;
}

function planta(m, { rectangulo, barra }) {
  const { d, r, apoyos, barras } = m;
  const alcance = r.direcciones.map(e => e.l + e.c / 1000 + 2 * e.longitudes.larga);
  const v = vista([-68, 35], 126, 124, 'PLANTA · D1 HORIZONTAL', Math.max(alcance[0] / .098, alcance[1] / (r.abaco ? .076 : .084)));
  const k = 1 / v.factor, x = d.l1 * k / 2, y = d.l2 * k / 2;
  const transformar = ([u, w]) => [u * k - x, w * k - y];
  const limites = r.direcciones.map(e => e.extremo ? -e.c / 2000 : 0);
  v.linea([[limites[0], limites[1]], [d.l1, limites[1]], [d.l1, d.l2], [limites[0], d.l2]].map(transformar), hormigon);
  for (const { xy, limites: huella } of apoyos) {
    if (huella) {
      const [[a, b], [c, d]] = huella;
      v.linea([[a, c], [b, c], [b, d], [a, d], [a, c]].map(transformar), hormigon, [2, 1]);
    }
    const [u, w] = transformar(xy);
    v.linea(rectangulo(d.c1 * k / 2000, d.c2 * k / 2000).map(([a, b]) => [a + u, b + w]), hormigon);
  }
  for (const [i, e] of r.direcciones.entries()) {
    const a = e.l * k / 2, b = e.lt * k / 2, central = e.franjas.central.ancho * k / 2000;
    const nivel = i ? -47 : 53;
    if (r.abaco) {
      const mitad = e.lAbaco * k / 2, base = i ? -54 : 42;
      const borde = i ? -b - (r.direcciones[0].extremo ? d.c1 / 2000 : d.lAbaco1 / 2) * k : b + d.lAbaco2 * k / 2;
      for (const u of [a - mitad, a + mitad]) {
        v.linea([punto(i, u, borde + (i ? -1 : 1)), punto(i, u, base)], cota);
      }
      dimension(v, [a - mitad, base], [a + mitad, base], metros(e.lAbaco), !!i, i ? -4 : 4);
    }
    for (const u of [-central, central]) v.linea([punto(i, -a, u), punto(i, a, u)], cota, [4, 1]);
    const marcas = [-b, -central, central, b];
    for (const u of marcas) {
      const inicio = i ? -alcance[1] * k / 2 - 1 : alcance[0] * k / 2 + 1;
      v.linea([punto(i, inicio, u), punto(i, nivel + (i ? -1 : 1), u)], cota);
    }
    for (let n = 1; n < 4; n++) {
      const u = marcas[n - 1], w = marcas[n];
      dimension(v, [u, nivel], [w, nivel], metros((w - u) / k), !i, i ? -4 : 4);
    }
  }
  for (const f of barras) for (const { trazo } of f.piezas) barra(v, trazo.map(transformar), f.superior);
  for (const { xy, columna } of apoyos) {
    recorrerBrazos(d, columna, (a, b) => barra(v, [a,b].map(([u,w]) =>
      transformar([xy[0] + u/1000, xy[1] + w/1000])), false));
  }
  v.texto(0, -57, 'Trazo continuo inferior · Discontinuo superior');
  return v;
}

function cortes({ d, r }, { rectangulo, barra }) {
  const largo = Math.max(...r.direcciones.map(e => e.l + e.c / 1000 + 2 * e.longitudes.larga));
  const v = vista([65, -48], 130, 96, 'CORTES · COLUMNA Y CENTRAL', Math.max(largo / .118, d.h / 4, (d.hAbaco || 0) / 3));
  const k = 1 / v.factor, y = d.h * k / 2000;
  for (const [i, e] of r.direcciones.entries()) {
    const a = e.l * k / 2, c = e.c * k / 2000;
    // Despiece paralelo al corte para que aun a 1:125 se lean las dos capas.
    const z = y + 1;
    const L = e.longitudes, inicio = e.extremo ? -a - c : -a;
    for (const col of [true, false]) {
      const nivel = 22 - i * 39 - (col ? 0 : 19);
      const f = col ? e.franjas.columna : e.franjas.central;
      v.linea(rectangulo((a - inicio) / 2, y).map(([u, w]) => [u + (a + inicio) / 2, nivel + w]), hormigon);
      for (const signo of [-1, 1]) {
        const x = signo * a, borde = signo < 0 && e.extremo;
        if (col) {
          const fondo = nivel - y, bajo = fondo - (d.hAbaco || 0) * k / 1000;
          if (r.abaco) {
            const mitad = e.lAbaco * k / 2, izq = x - (borde ? c : mitad), der = x + mitad;
            v.linea([[izq, fondo], [izq, bajo], [der, bajo], [der, fondo]], hormigon);
            if (signo > 0) {
              const u = der + 4;
              for (const h of [fondo, bajo]) v.linea([[der, h], [u, h]], cota);
              dimension(v, [bajo, u], [fondo, u], '', true);
              v.texto(u + 6, (fondo + bajo) / 2, d.hAbaco + ' mm');
            }
          }
          v.linea([[x - c, bajo], [x - c, bajo - 4], [x + c, bajo - 4], [x + c, bajo]], hormigon);
        }
        if (!(borde ? f.negExterior : f.negInterior)?.s) continue;
        for (const l of col ? [L.larga, L.corta] : [L.central]) {
          const u = x - signo * (c + k * l), w = borde ? x - c + (r.estribos?.recubrimientoBarras ?? d.recubrimiento) * k / 1000 : x + signo * (c + k * l);
          const h = nivel + z + (l === L.corta ? 1.7 : 0);
          barra(v, borde ? [[w, h - .8], [w, h], [u, h]] : [[w, h], [u, h]], false);
          v.linea([[u, h], [u, h + .8]], cota);
        }
      }
      const ini = e.extremo ? -a + c - L.entrega * k : -a;
      if (f.positivo.s) {
        const inferior = nivel - z - (col && r.abaco ? d.hAbaco * k / 1000 : 0);
        barra(v, [[ini, inferior], [a, inferior]], false);
        if (!col) barra(v, [[e.extremo ? ini : ini + L.retiro * k, nivel - z - 2], [a - L.retiro * k, nivel - z - 2]], false);
      }
      const texto = col ? (r.abaco?.califica ? 'Columna · 33% ' : 'Columna · 30% ') + metros(L.larga) + ' / 20% ' + metros(L.corta) + ' · inf. continua'
        : 'Central · 22% ' + metros(L.central) + ' · retiro 15% ' + metros(L.retiro) + ' · ½ continua';
      v.texto(0, nivel + 8, 'D' + (i + 1) + ' · ' + texto);
    }
  }
  return v;
}

function detalle({ d, r, critico, barras }, { rectangulo, barra }) {
  const c = critico.columna;
  const v = vista([-68, -62], 126, 68, (r.abaco ? 'SECCIONES CRÍTICAS · ' : 'SECCIÓN CRÍTICA · ') + c.tipo.toUpperCase() + (c.direccion ? ' ' + c.direccion : ''),
    r.abaco ? (Math.max(d.lAbaco1, d.lAbaco2) * 1000 + r.dPunzonamiento - d.hAbaco) / 36 : Math.max((d.c1 + 3 * d.h) / 54, (d.c2 + 3 * d.h) / 46));
  const k = 1 / v.factor, x = d.c1 * k / 2000, y = d.c2 * k / 2000;
  const centro = ([a, b]) => [a - 30, b - 5];
  const seccion = (a, b, dp) => {
    const margen = dp * k / 2000;
    const izq = c.libres.includes(0) ? -x : -a, bajo = c.libres.includes(1) ? -y : -b;
    v.linea(rectangulo((a - izq) / 2, (b - bajo) / 2).map(([u, w]) => centro([u + (a + izq) / 2, w + (b + bajo) / 2])), hormigon);
    const u = c.libres.includes(0) ? izq : izq - margen, w = c.libres.includes(1) ? bajo : bajo - margen;
    const puntos = [[a + margen, w], [a + margen, b + margen], [u, b + margen]];
    if (!c.libres.includes(0)) puntos.push([u, w]);
    if (!c.libres.includes(1)) puntos.unshift([u, w]);
    v.linea(puntos.map(centro), cota, [2, 1]);
  };
  seccion(x, y, r.dPunzonamiento);
  if (r.abaco) seccion(d.lAbaco1 * k / 2, d.lAbaco2 * k / 2, r.dPunzonamiento - d.hAbaco);
  dimension(v, [-x - 30, -29], [x - 30, -29], d.c1 + ' mm', false, r.abaco ? -4.5 : -3);
  dimension(v, [-y - 5, -55], [y - 5, -55], d.c2 + ' mm', true, -4);
  for (const f of barras) {
    if (f.superior && f.s) continue;
    const j = 1 - f.i, ancho = r.direcciones[j].c / 2000;
    for (const { puntos, apoyo } of f.piezas) {
      const u = puntos[0][j] - critico.xy[j];
      if (apoyo ? apoyo !== critico : Math.abs(u) >= ancho || !f.posicion.includes('Col inf')) continue;
      const a = (r.direcciones[f.i].c / 2000 + d.h / 1000) * k;
      barra(v, [c.libres.includes(f.i) ? -a + d.h * k / 1000 : -a, a].map(w => centro(punto(f.i, w, u * k))), !!apoyo);
    }
  }
  const rotulos = ['Perímetro a d/2 = ' + (r.dPunzonamiento / 2).toFixed(1) + ' mm',
    'bo = ' + c.bo.toFixed(1) + ' mm', 'vu / φvc = ' + c.uso.toFixed(2) + (c.tipo === 'esquina' ? ' · Vu / límite = ' + (c.Vu / c.limite).toFixed(2) : ''),
    ...c.transferencias.map(t => 'D' + t.direccion + ' · extra superior ' + (t.barrasExtra ?? '—') + ' Ø' + d.diametro),
    'Integridad · 2 inferiores por eje', (r.direcciones.some(e => e.gancho) ? 'Gancho ldh ' : 'ldh ') + Math.ceil(r.ldh) + ' / B ' + Math.ceil(r.empalme) + ' mm'];
  if (r.abaco) rotulos.splice(3, 0, 'Ábaco · bo = ' + metros(c.bordeAbaco.bo) + ' mm',
    'Exterior · vu / φvc = ' + metros(c.bordeAbaco.uso));
  rotulos.forEach((t, i) => v.texto(27, 15 - i * (r.abaco ? 5.4 : 6.5), t));
  return v;
}

function isometrica({ d, r, barras, apoyos }, camara) {
  const v = grupo([65, 49], .01, 'VISTA ISOMÉTRICA', 94);
  v.ancho = 130;
  v.texto(0, 36, 'Sin escala');
  const [x, y] = r.direcciones.map(e => e.extremo ? -e.c / 2000 : 0);
  const h = d.h / 2000;
  const caras = extruir([[y, -h], [d.l2, -h], [d.l2, h], [y, h]], x, d.l1, { relleno: '#CED4D9' });
  const bajo = -h - (d.hAbaco || 0) / 1000;
  for (const { xy: [u, w], limites } of apoyos) {
    if (limites) {
      const [[x1, x2], [y1, y2]] = limites;
      caras.push(...extruir([[y1, bajo], [y2, bajo], [y2, -h], [y1, -h]], x1, x2, { relleno: '#94A9B4' }));
    }
    const a = d.c1 / 2000, b = d.c2 / 2000;
    caras.push(...extruir([[w - b, bajo], [w + b, bajo], [w + b, bajo - .8], [w - b, bajo - .8]],
      u - a, u + a, { relleno: '#758994' }));
  }
  const acero = barras.flatMap(f => f.piezas.map(p => p.trazo));
  for (const { xy, columna } of apoyos) {
    recorrerBrazos(d, columna, (a, b) => {
      const z = h - (d.recubrimiento + d.diametroEstribo / 2) / 1000;
      const p = ([u,w], altura) => [xy[0] + u/1000, xy[1] + w/1000, altura];
      acero.push([p(a,z), p(b,z), p(b,-z), p(a,-z), p(a,z)]);
    });
  }
  return proyectarArmado(v, caras, acero, camara);
}

function vistasSinVigas(m, util, id, camara) {
  if (id === 'detalle' && m.refuerzo.length) return detalleEstribos(m, util);
  const dibujar = { planta, perfil: cortes, detalle, '3d': isometrica };
  return dibujar[id](m, id === '3d' ? camara : util);
}

function datosSinVigas(m, util) {
  const { d, r } = m;
  const porcentaje = r.abaco?.califica ? '33%' : '30%';
  const ganchos = r.direcciones.filter(e => e.gancho).map(e => e.gancho.angulo + '° en D' + e.direccion).join(' y ');
  return { titulo: 'LOSA SIN VIGAS', subtitulo: 'Armado por franjas y punzonamiento',
    grupos: ['planta', 'perfil', 'detalle', '3d'].map(id => vistasSinVigas(m, util, id)),
    filas: [['Ejes D1 × D2', d.l1 + ' × ' + d.l2 + ' m'], ['h / recubrimiento', d.h + ' / ' + d.recubrimiento + ' mm'],
      ['Columna c1 × c2', d.c1 + ' × ' + d.c2 + ' mm'],
      ['qu / uso vu', r.qu.toFixed(2) + ' kN/m² / ' + r.uso.toFixed(2)]],
    notas: [...(r.abaco ? [`Ábaco ${d.hAbaco} mm · ${d.lAbaco1} × ${d.lAbaco2} m`] : []),
      'D1 horizontal y D2 vertical. Col = franja de columna. Separaciones c/ en cm. Negativos desde la cara (fig. C.13.3.8).',
      'Cortes con barras desplazadas para distinguir longitudes. Inferiores 150 mm dentro del apoyo exterior. Retiro desde el eje interior.',
      'Columna inferior continua. Central, mitad continua y resto recortado (rec). Extra superior al ' + porcentaje + '.',
      'Un panel con dos apoyos por dirección. No duplique las barras sobre apoyos interiores compartidas con el panel vecino.',
      'Las cantidades incluyen el borde paralelo y el ajuste de las medias franjas para pasar dos inferiores por dirección dentro de la jaula.',
      'Barras de ' + porcentaje + ' y 20% alternadas, con separación conjunta. Empalme B según memoria.',
      ...(ganchos ? ['Superiores de borde (ext) hasta el exterior de la losa con gancho de ' + ganchos + ' (C.13.3.4).'] : [])] };
}

// Planta y corte local en la misma escala. La dirección positiva siempre tiene brazo.
function detalleEstribos({ d, r }, { barra, rectangulo }) {
  const tipos = r.columnas.filter(c => c.estribos);
  const c = tipos.reduce((a, b) => a.uso >= b.uso ? a : b);
  const e = c.estribos, dp = r.dPunzonamiento, t = d.separacionRamas, s = d.sEstribo;
  const ancho = (d.ramasEstribo - 1) * t;
  const exterior = lineaExterior(d, c, dp, e.alcance);
  const v = vista([-68, -62], 126, 68, 'PUNZONAMIENTO · ' + c.tipo.toUpperCase() + (c.direccion ? ' ' + c.direccion : '') + ' · mm',
    Math.max((d.c1 + 2 * e.alcance + dp) / 46, (d.c2 + 2 * e.alcance + dp) / 40, d.h / 11));
  const k = 1 / (1000 * v.factor);
  const centro = ([x, y]) => [-31 + k * x, -2 + k * y];
  v.linea(rectangulo(d.c1 / 2, d.c2 / 2).map(centro), hormigon);
  const x = (d.c1 + dp) / 2, y = (d.c2 + dp) / 2;
  const izq = c.direccion === 1 ? -d.c1 / 2 : -x, inf = c.direccion === 2 ? -d.c2 / 2 : -y;
  const interior = [[x, inf], [x, y], [izq, y]];
  if (c.direccion !== 1) interior.push([izq, inf]);
  if (c.direccion !== 2) interior.unshift([izq, inf]);
  for (const puntos of [interior, exterior]) v.linea(puntos.map(centro), cota, [1, .6]);
  recorrerBrazos(d, c, (a, b) => {
    barra(v, [a, b].map(centro), false);
    for (const [u, w] of [a, b]) {
      const [i, j] = centro([u, w]);
      const dx = a[0] === b[0] ? .4 : 0, dy = dx ? 0 : .4;
      barra(v, [[i - dx, j - dy], [i + dx, j + dy]], false);
    }
  });
  dimension(v, [-31 - k * ancho / 2, -25], [-31 + k * ancho / 2, -25], (d.ramasEstribo - 1) + ' × ' + enCm(t) + ' = ' + enCm(ancho) + ' cm', false, -4);
  dimension(v, [-2 - k * ancho / 2, -57], [-2 + k * ancho / 2, -57], metros(ancho), true, -3);
  v.texto(29, 20, 'Corte D1 · ganchos 6Ø');
  const inicio = 29 - k * e.alcance / 2, fin = inicio + k * e.alcance, z = d.h * k / 2;
  const alto = z - (d.recubrimiento + d.diametroEstribo / 2) * k;
  const gancho = 6 * d.diametroEstribo * k / Math.SQRT2;
  for (const nivel of [9 - z, 9 + z]) v.linea([[inicio - 4, nivel], [fin + 5, nivel]], hormigon);
  v.linea([[inicio, 9 - z - 2], [inicio, 9 - z]], hormigon);
  for (let n = 1; n <= e.filas; n++) {
    const u = inicio + n * s * k;
    barra(v, [[u + gancho, 9 + alto - gancho], [u, 9 + alto], [u, 9 - alto], [u + gancho, 9 - alto + gancho]], false);
  }
  dimension(v, [inicio, 0], [fin, 0], 'Alcance ' + metros(e.alcance), false, -4);
  // Etiquetas apartadas de los dos intervalos cortos para que se lean a escala.
  const paso = s * k;
  for (const u of [inicio, inicio + paso, inicio + 2 * paso]) {
    v.linea([[u, 9 + z + .3], [u, 16.5]], cota);
  }
  v.linea([[inicio - 3, 16], [inicio + 2 * paso + 3, 16]], cota);
  v.texto(inicio - 8, 15.5, '1ª ' + enCm(s) + ' cm');
  v.texto(inicio + 2 * paso + 8, 15.5, 'c/' + enCm(s) + ' cm');
  v.texto(29, -9, 'I interior · B1 y B2 de borde');
  v.texto(29, -14, 'Secciones a d/2 = ' + metros(dp / 2));
  tipos.forEach((tipo, i) => v.texto(29, -20 - 5 * i,
    (tipo.direccion ? 'B' + tipo.direccion : 'I') + ' · ' + rotuloEstribo(d, tipo.estribos)));
  return v;
}

module.exports = { armadoSinVigas, vistasSinVigas, datosSinVigas };
