const { num: numeroVisible, divisiones } = require('../../../frava-canal/src/draw/numero');
// Las leyendas se sitúan fuera del área de trazado para que los máximos
// de series coincidentes se lean también en impresión monocroma.
function serieSvg({ datos, series, ejeX, ejeY, barras, limite, techo, diseno, marcas = [], dec = 2 }) {
  const colores = ['#12384B', '#AB501F', '#487989', '#6C417D', '#417243', '#9A3647'];
  const tonos = ['#173D54', '#8299A6', '#E0E7EA', '#9369A0', '#689967', '#C66978'];
  const trazos = ['none', '8 4', '2 3', '10 3 2 3', '5 2', '12 5'];
  const n = series.length;
  const inicio = 28 + 16 * n, fondo = inicio + 128;
  const texto = (x, y, t, ancla = 'middle') => '<text x="' + x + '" y="' + y + '" text-anchor="' + ancla + '">' + t + '</text>';
  const linea = (x, y, fin, color, patron = 'none', ancho = 1) =>
    `<path d="M${x} ${y}H${fin}" stroke="${color}" stroke-width="${ancho}" stroke-dasharray="${patron}"/>`;
  const fijo = v => numeroVisible(v, dec);
  const maximos = series.map(([k]) => datos.filter(p => Number.isFinite(p[k])).reduce(
    (a, p) => !a || p[k] > a[k] ? p : a, null));
  const max = Math.max(limite ?? 0, ...series.map(([k], i) => maximos[i]?.[k] ?? 0)) || 1;
  const escala = techo ?? max;
  const valores = datos.flatMap(p => series.map(([k]) => p[k]).filter(Number.isFinite));
  const minimo = marcas.length ? Math.min(escala * .95, ...valores) * .98 : barras ? Math.min(0, ...valores) : 0;
  const y = v => fondo - 128 * (Math.min(escala, v) - minimo) / (escala - minimo);
  const ancho = 348 / datos.length;
  const x = (p, i) => barras || datos.length === 1 ? 66 + (i + .5) * ancho :
    66 + 348 * (p.x - datos[0].x) / (datos.at(-1).x - datos[0].x);
  let cuerpo = texto(6, 13, ejeY, 'start') + texto(240, fondo + 37, ejeX);
  for (const [i, v] of divisiones(minimo, escala, dec).entries()) {
    cuerpo += texto(60, y(v) + 4, (v === escala && max > escala ? '≥' : '') + fijo(v), 'end')
      + linea(66, y(v), 414, i ? '#B7C6CD' : '#334550');
  }
  if (minimo < 0) cuerpo += linea(66, y(0), 414, '#334550');
  for (const t of marcas) cuerpo += `<path d="M${x({ x: t })} ${inicio}V${fondo}" stroke="${t === diseno ? '#183848' : '#AC491C'}" stroke-dasharray="4 2"/>`;
  let ultimo = -Infinity;
  datos.forEach((p, i) => {
    const u = x(p, i);
    const distancia = barras ? 28 : 58;
    if (i === datos.length - 1 || (u - ultimo >= distancia && x(datos.at(-1), datos.length - 1) - u >= distancia)) {
      cuerpo += texto(u, fondo + 16, p.etiqueta ?? p.x.toFixed(2));
      ultimo = u;
    }
  });
  series.forEach(([k, nombre], j) => {
    const pico = maximos[j], color = colores[j], fila = 28 + j * 16;
    const marca = datos.find(p => p.x === diseno);
    const valor = pico ? ' · máx. ' + fijo(pico[k]) + ' en ' + (pico.etiqueta ?? pico.x.toFixed(2)) : ' · sin datos';
    const muestra = barras
      ? `<rect x="10" y="${fila - 9}" width="24" height="9" fill="${tonos[j]}" stroke="#263E4A"/>`
      : linea(8, fila - 4, 39, color, trazos[j], 2.5);
    cuerpo += muestra
      + texto(46, fila, nombre + valor + (Number.isFinite(marca?.[k]) ? ' · diseño ' + fijo(marca[k]) : ''), 'start');
    let ruta = '', unir = false;
    datos.forEach((p, i) => {
      if (!Number.isFinite(p[k])) { unir = false; return; }
      const a = x(p, i), b = y(p[k]);
      if (barras) {
        const w = ancho * .72 / n;
        cuerpo += `<rect x="${a + (j - n / 2) * w}" y="${Math.min(b, y(0))}" width="${w * .94}" height="${Math.abs(y(0)-b)}" fill="${tonos[j]}" stroke="#263E4A" stroke-width=".6"/>`;
      } else {
        ruta += (unir ? 'L' : 'M') + a + ' ' + b;
        unir = true;
        cuerpo += `<circle cx="${a}" cy="${b}" r="${p === marca ? 4 : 1.5}" fill="${color}" stroke="${p === marca ? 'black' : color}"/>`;
      }
    });
    if (ruta) cuerpo += `<path d="${ruta}" fill="none" stroke="${color}" stroke-dasharray="${trazos[j]}" stroke-width="2"/>`;
  });
  if (limite) cuerpo += linea(66, y(limite), 414, '#181818', '10 3 2 3', 1.5);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 ${fondo+45}" font-family="sans-serif" font-size="11" fill="#142836">${cuerpo}</svg>`;
}

const mecanismos = [['fatiga', 'Fatiga'], ['erosion', 'Erosión']];
function curvaEspesor(r, pca) {
  const datos = r.curva.map(p => ({ ...p, x: p.h }));
  if (r.h != null && !datos.some(p => p.x === r.h)) {
    datos.push({ ...r, x: r.h, relacion: r.relacionMaxima });
    datos.sort((a, b) => a.x - b.x);
  }
  return serieSvg({ datos, ejeX: 'Espesor (mm)', ejeY: pca ? 'Consumo (%)' : 'Uso (–)',
    series: pca ? mecanismos : [['relacion', 'Uso máximo']], limite: pca ? 100 : 1,
    techo: pca ? 200 : undefined, diseno: r.h, dec: pca ? 2 : 4 });
}

module.exports = { serieSvg, mecanismos, curvaEspesor };
