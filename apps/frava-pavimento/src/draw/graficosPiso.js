const { rotulos } = require('../opcionesPiso');
const { svg } = require('./documentoPavimento');

const altoPlanta = cargas => 76 * Math.ceil(cargas.length / 4);

// Un paño por hipótesis independiente. El número remite a la tabla.
function plantaPiso(cargas) {
  return svg(altoPlanta(cargas), cargas.map(({ ubicacion, tipo, apoyos }, i) => {
    const x = ubicacion === 'esquina' ? 7 : 40;
    const y = ['borde', 'esquina'].includes(ubicacion) ? 8 : 26;
    const puntos = apoyos === 4 ? [[28, 17], [52, 17], [28, 35], [52, 35]]
      : apoyos === 2 ? [[27, y], [53, y]] : [[x, y]];
    const carga = tipo === 'uniforme' ? '<rect x="13" y="13" width="54" height="26" fill="#559bb4"/>'
      : tipo === 'lineal' ? `<path d="M15 ${y}h50" stroke="#005c88" stroke-width="5"/>`
      : puntos.map(([a, b]) => `<circle cx="${a}" cy="${b}" r="4" fill="#005c88"/>`).join('');
    return `<g transform="translate(${i % 4 * 85 + 2} ${Math.floor(i / 4) * 76})">
      <rect x="7" y="8" width="66" height="36" fill="#e1eff4" stroke="#405565"/>
      ${ubicacion === 'junta' ? '<path d="M7 26H73" stroke="#af4014" stroke-width="2" stroke-dasharray="4 2"/>' : ''}
      ${carga}<text x="40" y="62" text-anchor="middle">${i + 1} · ${rotulos[ubicacion]}</text></g>`;
  }).join(''));
}

function seccionPiso(e, r) {
  const alto = r.h * 0.21;
  const fibras = Array.from({ length: 32 }, (_, i) =>
    `M${16 + i % 16 * 20} ${30 + alto * (i < 16 ? 0.22 : 0.78)}l9 ${i % 3 ? -6 : 6}`).join(' ');
  return svg(alto + 72, `<text x="10" y="18">Losa con macrofibra · h = ${r.h} mm</text>
    <rect x="10" y="30" width="320" height="${alto}" fill="#c8dce6"/>
    <path d="${fibras}" stroke="#477385" stroke-width="1.5"/>
    ${e.junta ? `<path d="M170 30v${e.junta.tipo === 'serrada' ? alto / 3 : alto}" stroke="#fff" stroke-width="4"/>` : ''}
    ${r.pasador ? `<path d="M112 ${30 + alto / 2}h116" stroke="#af4014" stroke-width="5"/>` : ''}
    <rect x="10" y="${30 + alto}" width="320" height="9" fill="#ebd6a9"/>
    <text x="10" y="${57 + alto}">Suelo · ${r.pasador ? 'Pasadores Ø' + e.junta.pasador + ' cada ' + (e.junta.separacion ?? 300) + ' mm' : 'Sin pasadores'}</text>`);
}

function curvaPiso(r) {
  const x = h => 44 + (h - 150) * 1.1;
  const y = v => 160 - 68 * Math.min(2, v);
  const puntos = r.curva.map((p, i) => p.relacion == null ? '' :
    `<circle cx="${x(p.h)}" cy="${y(p.relacion)}" r="2.5" fill="#005c88"/>
    ${r.curva[i - 1]?.relacion == null ? '' : `<path d="M${x(p.h - 10)} ${y(r.curva[i - 1].relacion)}L${x(p.h)} ${y(p.relacion)}" stroke="#005c88" stroke-width="2"/>`}`).join('');
  return svg(210, `${[0, 1, 2].map(v => `<text x="36" y="${y(v) + 4}" text-anchor="end">${v === 2 ? '≥2' : v}</text>
    <path d="M44 ${y(v)}H319" stroke="${v === 1 ? '#af4014' : '#a9bbc5'}" stroke-dasharray="4 3"/>`).join('')}
    ${[150, 200, 250, 300, 350, 400].map(h => `<text x="${x(h)}" y="180" text-anchor="middle">${h}</text>`).join('')}
    <text x="180" y="202" text-anchor="middle">Espesor (mm)</text>${puntos}
    ${r.h == null ? '' : `<circle cx="${x(r.h)}" cy="${y(r.relacionMaxima)}" r="5" fill="#af4014"/>`}`);
}

module.exports = { altoPlanta, plantaPiso, seccionPiso, curvaPiso };
