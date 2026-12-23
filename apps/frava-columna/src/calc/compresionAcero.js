const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { seccionArmada, E, rango } = require('./seccionArmada');

const euler = s => Math.PI ** 2 * E / s ** 2;
const critica = (Fe, Fy) => Fy / Fe <= 2.25 ? Fy * 0.658 ** (Fy / Fe) : 0.877 * Fe;

function tramos(d, lineas, ri, esbelteces, avisos) {
  const { celosia = 'simple', angulo = 60, union = 'soldada', anchoBarra, espesorBarra } = d;
  const simple = celosia === 'simple';
  exigir(simple || celosia === 'doble', 'Seleccione celosía simple o doble.');
  exigir(['soldada', 'pernos-pretensionados', 'pernos-apriete-normal'].includes(union), 'Unión no válida.');
  rango(angulo, 30, 75, 'Ángulo');
  rango(anchoBarra, 20, 150, 'Ancho de barra');
  rango(espesorBarra, 3, 25, 'Espesor de barra');
  const recomendado = simple ? 60 : 45;
  if (angulo < recomendado) avisos.push(`Se recomienda un ángulo mínimo de ${recomendado}° para la celosía ${celosia}.`);
  if (simple && Math.max(...Object.values(lineas)) > 400)
    avisos.push('Más de 400 mm entre líneas. Se recomienda celosía doble o de angulares.');
  const rad = angulo * Math.PI / 180;
  return Object.entries(lineas).map(([eje, w]) => {
    const paso = (simple ? 2 : 1) * w / Math.tan(rad);
    const q = paso / ri;
    const normal = union === 'pernos-apriete-normal';
    if (normal || q > 40) esbelteces[eje] = Math.hypot(esbelteces[eje], normal ? q : 0.86 * q);
    const longitud = w / Math.sin(rad);
    const esbeltez = (simple ? 1 : 0.7) * longitud * Math.sqrt(12) / espesorBarra;
    return { eje, lineas: w, paso, longitud, esbeltez, limiteEsbeltez: simple ? 140 : 200,
      placaExtrema: w, placaIntermedia: w / 2 };
  });
}

function calcularAcero(datos) {
  const avisos = [];
  const caso = resolverCaso(datos, d => {
    const { Fy = 250, Pu, L, Kx = 1, Ky = 1 } = d;
    rango(Fy, 200, 450, 'Fy');
    exigir(Number.isFinite(Pu) && Pu > 0 && Pu <= 50000, 'Pu debe ser positiva y como máximo 50 000 kN.');
    rango(L, 500, 20000, 'Longitud');
    rango(Kx, 0.5, 2.5, 'Kx');
    rango(Ky, 0.5, 2.5, 'Ky');
    const { lineas, ri, ...r } = seccionArmada(d);
    r.peso = r.area * 7850e-6;
    r.pesoTotal = r.peso * L / 1000;
    r.esbeltezX = Kx * L / r.rx;
    r.esbeltezY = Ky * L / r.ry;
    const m = { x: r.esbeltezX, y: r.esbeltezY };
    const caras = ri ? tramos(d, lineas, ri, m, avisos) : [];
    r.esbeltezModificadaX = m.x;
    r.esbeltezModificadaY = m.y;
    const s = Math.max(m.x, m.y);
    r.modo = m.x >= m.y ? 'x' : 'y';
    r.Fe = euler(s);
    if (r.FeTorsion < r.Fe) {
      r.Fe = r.FeTorsion;
      r.modo = 'torsion';
    }
    r.cumpleEsbeltez = s <= 200;
    r.esbeltezComponente = ri ? Math.max(...caras.map(c => c.paso)) / ri : null;
    r.limiteComponente = ri ? 0.75 * s : null;
    r.cumpleComponente = !ri || r.esbeltezComponente <= r.limiteComponente;
    if (!r.cumpleComponente) avisos.push('Componente demasiado esbelto entre nudos. Acerque los nudos.');
    if (!r.cumpleEsbeltez) avisos.push('La esbeltez del miembro supera 200.');
    if (Fy > 250) avisos.push('Solicite el certificado de calidad del acero para confirmar Fy.');
    for (const [nombre, p] of Object.entries(r.paredes)) {
      if (!p.cumple) avisos.push(`Pared esbelta (${nombre}). Límite λr = ${p.limite.toFixed(2)}. Aumente el espesor.`);
    }
    r.cumpleParedes = Object.values(r.paredes).every(p => p.cumple);
    if (!r.cumpleParedes) return { ...r, tramos: caras, Fcr: null, phiPn: null, relacion: null, caras: null, cumpleCelosia: null, cumple: false };
    r.Fcr = critica(r.Fe, Fy);
    r.phiPn = 0.9 * r.Fcr * r.area / 1000;
    r.relacion = Pu / r.phiPn;
    r.caras = caras.map(c => {
      const fuerza = 0.01 * r.phiPn * c.longitud / c.lineas / (d.celosia === 'doble' ? 2 : 1);
      const phiPn = 0.9 * critica(euler(c.esbeltez), Fy) * d.anchoBarra * d.espesorBarra / 1000;
      return { ...c, fuerza, phiPn, relacion: fuerza / phiPn, cumple: c.esbeltez <= c.limiteEsbeltez && fuerza <= phiPn };
    });
    r.cumpleCelosia = r.caras.every(c => c.cumple);
    r.cumple = Pu <= r.phiPn && r.cumpleEsbeltez && r.cumpleComponente && r.cumpleCelosia;
    return r;
  });
  caso.avisos = avisos;
  caso.notas = [
    'APNB 1225004-1 es un anteproyecto en estudio. Solo se verifica compresión axial centrada.',
    'No incluye flexión, pórticos, columnas solo con presillas, elementos esbeltos (E.7), soldaduras, pernos ni placa base.',
    'En cuatro angulares se aplica E.6 por cara como criterio del proyectista.',
    'E.6.2 f indica un espesor de placas de asiento «no menor que un quinto» de la distancia entre líneas. Posible errata. El proyectista debe fijarlo, aquí no se verifica.',
    'Peso de la sección longitudinal sin celosías ni placas de asiento. Geometría sin redondeos de laminación.',
  ];
  return caso;
}

module.exports = { calcularAcero };
