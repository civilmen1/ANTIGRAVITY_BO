const { enCm, num } = require('../../../frava-canal/src/draw/numero');

function rotuloEstribo(d, e) {
  return 'Ø' + num(d.diametroEstribo, 'dato') + ' c/' + enCm(d.sEstribo) + ' cm · ' + d.ramasEstribo + ' ramas · ' + e.filas + ' filas';
}

// Un juego por apoyo. La planilla cuenta las piezas completas y el costo solo la parte del panel.
function despieceEstribos(d, apoyos) {
  const { diametroEstribo: db, ramasEstribo: n, separacionRamas: t, sEstribo: s } = d;
  const filas = [];
  for (const { columna: c } of apoyos) {
    const e = c.estribos;
    if (!e) continue;
    const nombre = c.direccion ? ' B' + c.direccion : ' I';
    const parte = c.direccion ? .5 : .25;
    const agregar = (marca, diametro, cantidad, largo) => {
      const posicion = marca + nombre;
      const fila = filas.find(f => f.posicion === posicion);
      if (fila) fila.cantidad += cantidad;
      else filas.push({ posicion, s: marca === 'Estribo' ? s : t, diametro, cantidad, longitud: largo / 1000, parte });
    };
    agregar('Estribo', db, e.brazos * e.filas * n / 2, 2 * (t + db + d.h - 2 * d.recubrimiento) + 12 * db);
    for (const [i, lado] of [d.c1, d.c2].entries()) {
      agregar('Portaestribo D' + (i + 1), d.diametro, (c.libres.includes(i) ? 1 : 2) * 2 * n, lado / 2 + (e.filas + 1) * s);
    }
  }
  return filas;
}

// Coordenadas en mm desde el eje del apoyo, con la cara libre al inicio de la dirección.
function recorrerBrazos(d, c, dibujar) {
  if (!c.estribos) return;
  const g = (d.ramasEstribo - 1) * d.separacionRamas / 2;
  for (const [i, lado] of [d.c1, d.c2].entries()) {
    for (const signo of c.libres.includes(i) ? [1] : [-1, 1]) {
      for (let k = 1; k <= c.estribos.filas; k++) {
        const u = signo * (lado / 2 + k * d.sEstribo);
        const rama = j => {
          const v = j * d.separacionRamas - g;
          return i ? [v, u] : [u, v];
        };
        for (let j = 0; j < d.ramasEstribo; j += 2) dibujar(rama(j), rama(j + 1));
      }
    }
  }
}

module.exports = { rotuloEstribo, despieceEstribos, recorrerBrazos };
