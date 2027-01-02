const { enCm } = require('../../../frava-canal/src/draw/numero');
const { dimension } = require('../../../frava-agua/src/draw/planosAgua');

function seccionNervada(d, seccion, dibujarNervio, etiquetas = {}) {
  const { h, hf, bw, s } = d;
  const { v, k } = seccion(3 * s / 1000, h);
  const mm = k / 1000, x = 1.5 * s, y = h / 2, ala = y - hf;
  const perfil = [[-x, y], [-x, ala]];
  for (const centro of [-s, 0, s]) {
    const a = centro - bw / 2, b = centro + bw / 2;
    perfil.push([a, ala], [a, -y], [b, -y], [b, ala]);
    dibujarNervio(v, centro, mm, -y, a);
  }
  perfil.push([x, ala], [x, y]);
  v.linea(perfil.map(([u, z]) => [u * mm, z * mm]), 'S-CONC');
  const cota = (clave, a, b, nivel, origen, vertical = false) => {
    for (const u of [a, b]) {
      const puntos = [origen, nivel].map(t => vertical ? [t, u * mm] : [u * mm, t]);
      v.linea(puntos, 'C-ANNO-DIMS');
    }
    dimension(v, [a * mm, nivel], [b * mm, nivel], (etiquetas[clave] ?? clave) + ' = ' + d[clave] + ' mm', vertical, Math.sign(nivel) * 5);
  };
  cota('s', -s, 0, y * mm + 10, y * mm);
  cota('bw', -bw / 2, bw / 2, -y * mm - 10, -y * mm);
  cota('h', -y, y, -x * mm - 7, -x * mm, true);
  cota('hf', ala, y, x * mm + 7, x * mm, true);

  return { perfil: perfil.map(([u, z]) => [u / 1000, z / 1000]), corte: v, mm };
}

function planoNervada({ d, r, diametro }, { seccion, circulo }) {
  const { ln, bw, recubrimiento = 20 } = d;
  const { nervio, loseta, riostras } = r;
  const n = nervio.positivo?.barras;
  const eje = recubrimiento + diametro / 2;
  const { perfil, corte } = seccionNervada(d, seccion, (v, centro, mm, fondo, a) => {
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? centro : a + eje + i * (bw - 2 * eje) / (n - 1);
      circulo(v, u * mm, (eje + fondo) * mm, diametro);
    }
  });

  const mm = 1 / (1000 * corte.factor);
  const nivel = (d.h - d.hf) * mm / 2;
  corte.linea([[-1.5 * d.s * mm, nivel], [1.5 * d.s * mm, nivel]], 'S-CONC-RBAR', [3, 1]);
  corte.trazos.at(-1).contorno = '#B52323';
  corte.texto(d.s * mm / 2, nivel + 6, 'Malla esquemática');
  if (n) corte.texto(-d.s * mm, -d.h * mm / 2 - 6, 'P1 · ' + n + ' Ø' + diametro);
  const rotulos = [];
  if (nervio.positivo) rotulos.push(n ? 'Nervio: ' + n + ' Ø' + diametro : 'Nervio: sin armado inferior viable');
  for (const [nombre, f] of [['interior', nervio.negativoInterior], ['exterior', nervio.negativoExterior]]) {
    if (f) rotulos.push('Superior ' + nombre + ': ' + (f.As == null ? 'sin armado viable' : 'As ≥ ' + f.As.toFixed(0) + ' mm² por nervio'));
  }
  rotulos.push('Loseta: As ≥ ' + loseta.As.toFixed(0) + ' mm²/m, s ≤ ' + enCm(loseta.sMax) + ' cm');
  if (riostras) rotulos.push('Riostras: ' + riostras);
  return {
    titulo: 'LOSA NERVADA', subtitulo: 'Sección transversal de tres módulos',
    perfil, profundidad: ln, corte, rotulos,
    notas: ['El cálculo da el área del acero superior y de la loseta; el calculista elige las barras.',
      'La planilla incluye solo las barras inferiores de los nervios.'],
  };
}

module.exports = { planoNervada, seccionNervada };
