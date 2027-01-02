const { enCm } = require('../../../frava-canal/src/draw/numero');
const { grupo, dimension } = require('../../../frava-agua/src/draw/planosAgua');
const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { extruir, proyectarArmado } = require('../../../frava-canal/src/draw/vista3d');
const { letraColumna } = require('../../../frava-agua/src/calc/xlsx');
const { armadoZapata, tieneArmado, acerosZapataCsv } = require('./acerosZapata');
const { estado } = require('./documentoZapata');

const acero = 'S-CONC-RBAR',
  hormigon = 'S-CONC',
  fino = 'C-ANNO-DIMS';
const fijo = (x) => x.toFixed(2);
const aro = (x, y, r) =>
  Array.from({ length: 25 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 12), y + r * Math.sin((i * Math.PI) / 12)]);

function planoLosa(caso, { rect, colocarPasadores, vista, opciones }) {
  const { entrada: d, resultado: r } = caso;
  const { A, B, ejes, columnas } = r,
    { cx, cy, h, Df = h } = d;
  const { barras, pasadores } = tieneArmado(r) ? armadoZapata(caso) : { barras: [], pasadores: [] };
  const alto = Math.max(Df + 0.3, h + r.pasadores.traslapo / 1000 + 0.15);
  const fila = ejes.X.map((x) => ({ x: x - A / 2, cx, cy }));
  const patas = colocarPasadores(
    {
      h,
      rec: d.recubrimiento ?? 75,
      pasadores: pasadores.length ? fila.map(() => ({ ...pasadores[0], cantidad: r.pasadores.barras })) : [],
    },
    { columnas: fila, ancho: A, fondo: B }
  );
  function nivel({ cara, direccion, rec, db }) {
    const z = (rec + (direccion === 'X' ? 0.5 : 1.5) * db) / 1000;
    return cara === 'inferior' ? z : h - z;
  }
  function posiciones(barra) {
    const { tramos, rec, db } = barra,
      l = tramos.at(-1).b,
      margen = (rec + db / 2) / 1000;
    const puntos = tramos.flatMap(({ a, b, n }) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / n));
    return [...puntos, l].map((x) => (x / l - 0.5) * (l - 2 * margen));
  }
  function planta() {
    const escala = elegirEscala(Math.max(A / 94, B / 86) * 1000),
      k = 1000 / escala;
    const v = grupo([-65, 26], 1 / k, 'PLANTA', 142);
    v.ancho = 132;
    v.texto(0, 59, 'Escala 1:' + escala + ' · Corte A-A por eje 1');
    const a = (A * k) / 2,
      b = (B * k) / 2;
    v.linea(rect(a, -b, b), hormigon);
    for (const [vertical, eje] of ['X', 'Y'].entries()) {
      const [l, t] = vertical ? [b, a] : [a, b];
      const pt = (x, y) => (vertical ? [-y, x] : [x, y]);
      const xs = ejes[eje].map((x) => x * k - l);
      xs.forEach((x, i) => {
        const [u, w] = pt(x, t + 5);
        v.linea([pt(x, -t), pt(x, t + 2)], fino, [4, 1, 1, 1]);
        v.linea(aro(u, w, 3), fino);
        v.texto(u, w - 0.85, vertical ? String(i + 1) : letraColumna(i));
      });
      for (const f of r.fajas[vertical ? 'X' : 'Y'].slice(1)) {
        const x = f.a * k - l;
        v.linea([pt(x, -t), pt(x, t)], fino, [1, 1]);
      }
      const cadena = [-l, ...xs, l];
      const cota = t + 6;
      for (const [i, x] of cadena.slice(1).entries()) {
        const y = vertical ? cota : -cota;
        const sep = x - cadena[i] < 8 ? 6 : 3;
        dimension(v, [cadena[i], y], [x, y], fijo((x - cadena[i]) / k), !!vertical, vertical ? sep : -sep);
      }
      const y = vertical ? cota + 10 : -cota - 10;
      dimension(v, [-l, y], [l, y], fijo((2 * l) / k), !!vertical, vertical ? 3 : -3);
    }
    for (const { x, y } of columnas)
      v.linea(rect((cx * k) / 2, (y - cy / 2) * k - b, (y + cy / 2) * k - b, x * k - a), hormigon);
    for (const [i, barra] of barras.entries()) {
      const horizontal = barra.direccion === 'X',
        l = (horizontal ? a : b) - barra.rec / escala;
      const t = (horizontal ? b : a) * (i < 2 ? -0.27 : 0.27);
      v.linea(
        [-l, l].map((x) => (horizontal ? [x, t] : [t, x])),
        acero,
        i < 2 ? undefined : [3, 1]
      );
      // Rótulo entre el primer eje y el límite de su faja, del lado con más espacio libre.
      const propio = horizontal ? 'X' : 'Y',
        otro = horizontal ? 'Y' : 'X';
      const u = ((ejes[propio][0] + r.fajas[otro][1].a) / 2) * k - (horizontal ? a : b);
      const lineas = [...ejes.X, ...r.fajas.Y.slice(1).map((f) => f.a)].map((x) => x * k - a);
      const libre = (x) => Math.min(...lineas.map((w) => Math.abs(w - x)));
      v.texto(...(horizontal ? [u, t + 0.8] : [libre(t + 3) >= libre(t - 3) ? t + 3 : t - 3, u]), 'P' + (i + 1));
    }
    v.texto(0, 53, 'Inferior continua · Superior discontinua · Fajas punteadas');
    return v;
  }
  function perfil() {
    const escala = elegirEscala(Math.max(A / 206, alto / 28) * 1000),
      k = 1000 / escala;
    const v = grupo([0, -68], 1 / k, 'CORTE A-A', 62);
    v.ancho = 252;
    const a = (A * k) / 2,
      z = -16,
      techo = z + h * k;
    v.texto(
      0,
      19,
      'Escala 1:' + escala + ' · Terreno ±0.00 m · Cara superior ' + fijo(h - Df) + ' m · Base −' + fijo(Df) + ' m'
    );
    v.linea(rect(a, z, techo), hormigon);
    let inicio = -a - 5;
    for (const { x } of fila) {
      const u = x * k,
        c = (cx * k) / 2;
      v.linea(rect(c, techo, z + alto * k, u), hormigon);
      v.linea(
        [
          [inicio, z + Df * k],
          [u - c, z + Df * k],
        ],
        'C-TOPO-EXST'
      );
      inicio = u + c;
    }
    v.linea(
      [
        [inicio, z + Df * k],
        [a + 5, z + Df * k],
      ],
      'C-TOPO-EXST'
    );
    for (const barra of barras) {
      const y = z + nivel(barra) * k;
      if (barra.direccion === 'X') {
        const l = a - barra.rec / escala;
        v.linea(
          [
            [-l, y],
            [l, y],
          ],
          acero
        );
      } else
        for (const x of posiciones(barra)) v.linea(aro(k * x, y, barra.db / 2 / escala), acero, undefined, '#B52323');
    }
    for (const linea of patas)
      v.linea(
        linea.map(([x, , w]) => [x * k, z + w * k]),
        acero
      );
    dimension(v, [z, -a - 7], [techo, -a - 7], fijo(h), true, -4);
    dimension(v, [-a, z - 5], [a, z - 5], fijo(A), false, -4);
    return v;
  }
  function iso() {
    const v = grupo([66, 31], 0.01, 'VISTA ISOMÉTRICA', 132);
    v.ancho = 122;
    v.texto(0, 54, 'Sin escala · Detalle parcial de ambas parrillas');
    const caras = extruir(rect(B / 2, 0, h), -A / 2, A / 2);
    for (const { x, y } of columnas)
      caras.push(
        ...extruir(rect(cy / 2, h, alto, y - B / 2), x - A / 2 - cx / 2, x - A / 2 + cx / 2).map((f) => ({
          ...f,
          orden: 1,
        }))
      );
    const lineas = [];
    for (const barra of barras) {
      const horizontal = barra.direccion === 'X',
        l = horizontal ? A : B;
      for (const u of posiciones(barra).slice(0, 8))
        lineas.push(
          [-l / 2 + barra.rec / 1000, -l * 0.1].map((x) => (horizontal ? [x, u, nivel(barra)] : [u, x, nivel(barra)]))
        );
    }
    v.texto(0, -41, 'Veredicto global · ' + estado(r.cumple));
    barras.forEach(({ eje, db, cara, direccion }, i) => {
      const { columnas, central } = r.armado[cara][direccion];
      v.texto(
        0,
        -47 - 5 * i,
        'P' +
          (i + 1) +
          ' · ' +
          eje +
          ' Ø' +
          db +
          ' · Columnas c/' +
          enCm(columnas.separacion, 1) + ' cm' +
          ' · Central c/' +
          enCm(central.separacion, 1) + ' cm'
      );
    });
    return proyectarArmado(v, caras, lineas, { alto: 90, ...opciones });
  }
  function detalle() {
    const v = grupo([199, -65], 0.01, 'EMPALMES Y PASADORES', 66);
    v.ancho = 114;
    v.texto(0, 21, 'Clase B · Cantidad por línea y longitud de empalme');
    barras.forEach(({ eje, cara, direccion }, i) => {
      const b = r.barras[cara][direccion];
      const y = 14 - 6 * i;
      v.texto(-30, y, 'P' + (i + 1) + ' · ' + eje);
      v.texto(0, y, String(b.cantidad));
      v.texto(30, y, fijo(b.empalme) + ' mm');
    });
    v.linea(
      [
        [-48, -8],
        [48, -8],
      ],
      fino
    );
    const p = r.pasadores;
    v.texto(0, -14, 'P5 · ' + p.barras + ' Ø' + p.diametro + ' por columna · Traslapo ' + fijo(p.traslapo) + ' mm');
    v.texto(0, -21, 'Desarrollo recto disponible ' + fijo(p.disponible) + ' mm');
    v.texto(0, -28, 'Hormigón ' + (d.fc ?? 21) + ' MPa · Acero ' + (d.fy ?? 420) + ' MPa');
    return v;
  }
  if (vista) return { planta, perfil, '3d': iso }[vista]();
  const filas = [
    ['Veredicto global', estado(r.cumple), true],
    ['Presión máxima', fijo(r.qmax) + ' kPa'],
    ['Armado por faja', 'Ø en mm y paso en cm', true],
  ];
  barras.forEach(({ eje, cara, direccion, db }, i) => {
    for (const [tipo, f] of Object.entries(r.armado[cara][direccion]))
      filas.push(['P' + (i + 1) + ' · ' + eje + ' · ' + tipo, 'Ø' + db + ' c/' + enCm(f.separacion, 1) + ' cm']);
  });
  return {
    titulo: 'LOSA DE CIMENTACIÓN',
    subtitulo: 'Planta y corte de armado',
    lamina: 'LC-01',
    grupos: [planta(), perfil(), iso(), detalle()],
    filas,
    csv: barras.length ? acerosZapataCsv(caso) : null,
    notas: [
      'Barras X por fuera de las Y en ambas caras. Empalmes clase B incluidos en planilla.',
      'Recubrimientos inferior y superior ' +
        (d.recubrimiento ?? 75) +
        ' y ' +
        (d.recubrimientoSuperior ?? 50) +
        ' mm. ' +
        r.pasadores.barras +
        ' pasadores Ø' +
        r.pasadores.diametro +
        ' por columna.',
      ...(!r.cumple ? ['No cumple. Revise la memoria y corrija el diseño antes de construir.'] : []),
    ],
  };
}
module.exports = { planoLosa };
