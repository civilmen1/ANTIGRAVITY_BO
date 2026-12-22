const tinta = '#183449';
const inicio = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220">';
const rotulo = (x, y, texto) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="12" fill="${tinta}">${texto}</text>`;

function dimensionesAxiales(d) {
  const { ala } = d;
  const afuera = d.orientacion === 'alas-afuera';
  const b = d.diametro ?? d.b ?? (afuera ? d.ancho + 2 * ala : d.ancho);
  const h = d.diametro ?? d.h ?? d.altura ?? d.alto;
  return { b, h, afuera };
}

function croquisAxial(d) {
  const { forma, ala, espesor: t, espesorAla: tf, espesorAlma: tw } = d;
  const { b, h, afuera } = dimensionesAxiales(d);
  const k = Math.min(200 / b, 145 / h);
  const x = 145 - b * k / 2, y = 100 - h * k / 2;
  const rect = (u, v, w, z) => `<rect x="${u}" y="${v}" width="${w}" height="${z}"/>`;
  let piezas = '', detalle = '';
  switch (forma) {
    case 'cuatro-angulares':
      for (const i of [0, 1]) for (const j of [0, 1]) {
        piezas += rect(i * (b - t), j * (h - ala), t, ala) + rect(i * (b - ala), j * (h - t), ala, t);
      }
      detalle = `4 L ${ala} × ${ala} × ${t} mm`;
      break;
    case 'dos-canales':
      for (const u of [0, b - ala]) piezas += rect(u, 0, ala, tf) + rect(u, h - tf, ala, tf);
      for (const u of afuera ? [ala - tw, b - ala] : [0, b - tw]) piezas += rect(u, 0, tw, h);
      detalle = `Dorsos a ${d.ancho} mm · ala ${ala} mm`;
      break;
    case 'cajon':
      piezas = rect(0, 0, b, h) + '<g fill="white">' + rect(t, t, b - 2 * t, h - 2 * t) + '</g>';
      detalle = `Espesor ${t} mm`;
      break;
    case 'i-soldada':
      piezas = rect(0, 0, b, tf) + rect(0, h - tf, b, tf) + rect((b - tw) / 2, tf, tw, h - 2 * tf);
      detalle = `Ala ${tf} mm · alma ${tw} mm`;
      break;
    default:
      piezas = d.diametro ? `<circle cx="${b / 2}" cy="${b / 2}" r="${b / 2}"/>` : rect(0, 0, b, h);
      detalle = 'Madera · grupo ' + d.grupo;
  }
  const derecha = x + b * k, abajo = y + h * k;
  return inicio + `<g transform="translate(${x} ${y}) scale(${k})" fill="${forma ? tinta : '#bc854c'}">${piezas}</g>
    <path stroke="${tinta}" fill="none" d="M${x} 182 H${derecha} M${x} 177 v10 M${derecha} 177 v10 M255 ${y} V${abajo} M250 ${y} h10 M250 ${abajo} h10"/>`
    + rotulo(145, 198, (d.diametro ? 'Ø ' : '') + b + ' mm') + rotulo(286, 104, h + ' mm')
    + rotulo(145, 16, detalle) + '</svg>';
}

function elevacionCelosia(d, c) {
  const simple = d.celosia === 'simple';
  const k = Math.min(164 / c.lineas, 150 / c.paso);
  const w = c.lineas * k, h = c.paso * k, x = 125 - w / 2, y = 105 - h / 2;
  const barras = simple ? `M0 0 L${w} ${h / 2} L0 ${h}` : `M0 0 L${w} ${h} M0 ${h} L${w} 0`;
  return inicio + `<g transform="translate(${x} ${y})" fill="none">
    <path d="M0 0 V${h} M${w} 0 V${h}" stroke="${tinta}" stroke-width="7"/>
    <path d="${barras}" stroke="#00796b" stroke-width="4"/>
    <path d="M${w + 9} 0 H${308 - x} M${w + 9} ${h} H${308 - x}" stroke="${tinta}" stroke-dasharray="3 3"/></g>`
    + rotulo(125, 17, `Cara ${c.eje.toUpperCase()} · ${d.angulo}° con el eje`)
    + rotulo(264, 100, 'Paso') + rotulo(264, 116, c.paso.toFixed(1) + ' mm')
    + rotulo(150, 204, `Barras ${d.anchoBarra} × ${d.espesorBarra} mm`) + '</svg>';
}

module.exports = { dimensionesAxiales, croquisAxial, elevacionCelosia };
