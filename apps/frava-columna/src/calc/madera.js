const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { rango } = require('./seccionArmada');

// ONUDI, tabla 2. Conversión de kgf/cm² a MPa.
const grupos = {};
for (const [grupo, valores] of Object.entries({
  A: [210, 145, 145, 40, 15, 95000, 130000],
  B: [150, 105, 110, 28, 12, 75000, 100000],
  C: [100, 75, 80, 15, 8, 55000, 90000],
})) {
  const [fm, ft, fc, perpendicular, fv, Emin, Eprom] = valores.map(v => v * 0.0980665);
  grupos[grupo] = { fm, ft, fc, perpendicular, fv, Emin, Eprom };
}

function calcularMadera(datos) {
  const avisos = [];
  const caso = resolverCaso(datos, ({ grupo, seccion, N, Lx, Ly, Kx = 1, Ky = 1, provisional = false,
    b, h, diametro, areaApoyo, densidad, longitudFisica }) => {
    exigir(['A', 'B', 'C'].includes(grupo), 'Seleccione el grupo de madera.');
    exigir(typeof provisional === 'boolean', 'Indique si la columna es provisional.');
    exigir(Number.isFinite(N) && N > 0 && N <= 5000, 'N debe ser positiva y como máximo 5000 kN.');
    rango(Lx, 200, 12000, 'Lx');
    rango(Ly, 200, 12000, 'Ly');
    rango(Kx, 0.5, 2.5, 'Kx');
    rango(Ky, 0.5, 2.5, 'Ky');
    const circular = seccion === 'circular';
    exigir(circular || seccion === 'rectangular', 'Seleccione la sección.');
    if (circular) rango(diametro, 40, 600, 'Diámetro');
    else {
      rango(b, 40, 600, 'Ancho');
      rango(h, 40, 600, 'Altura');
    }
    const area = circular ? Math.PI * diametro ** 2 / 4 : b * h;
    const rx = circular ? diametro / 4 : h / Math.sqrt(12);
    const ry = circular ? diametro / 4 : b / Math.sqrt(12);
    const esbeltezX = Kx * Lx / rx, esbeltezY = Ky * Ly / ry;
    const s = Math.max(esbeltezX, esbeltezY);
    const { fc, perpendicular, Emin } = grupos[grupo];
    const esbeltezCritica = 2.22 * Math.sqrt(Emin / fc);
    const esbeltezLimite = provisional ? 150 : 100;
    let clase = 'corta', fcAdmisible = fc;
    if (s > esbeltezCritica) {
      clase = 'larga';
      fcAdmisible = Math.PI ** 2 * Emin / (3 * s ** 2);
      avisos.push('Columna larga. Controla el pandeo de Euler con factor 3.');
    } else if (s > 34.64) {
      clase = 'intermedia';
      fcAdmisible *= 1 - (s / esbeltezCritica) ** 4 / 3;
    }
    const Nadm = fcAdmisible * area / 1000;
    const cumpleEsbeltez = s <= esbeltezLimite;
    if (!cumpleEsbeltez) avisos.push(`La esbeltez supera el límite de ${esbeltezLimite}.`);
    let apoyo = null;
    if (areaApoyo != null) {
      rango(areaApoyo, 1000, area * (1 + 1e-9), 'Área de apoyo');
      const esfuerzo = N * 1000 / areaApoyo;
      apoyo = { esfuerzo, admisible: perpendicular, cumple: esfuerzo <= perpendicular };
      if (!apoyo.cumple) avisos.push('El apoyo sobre madera no alcanza para la compresión perpendicular a la fibra.');
    }
    for (const valor of [densidad, longitudFisica]) {
      if (valor != null) exigir(Number.isFinite(valor) && valor > 0, 'La densidad y la longitud física deben ser positivas.');
    }
    const peso = densidad == null ? null : area * densidad / 1e6;
    const pesoTotal = peso == null || longitudFisica == null ? null : peso * longitudFisica / 1000;
    return { area, rx, ry, peso, pesoTotal, esbeltezX, esbeltezY, esbeltezCritica, esbeltezLimite, clase,
      modo: esbeltezX >= esbeltezY ? 'x' : 'y', fcAdmisible, Nadm, relacion: N / Nadm, cumpleEsbeltez, apoyo,
      cumple: N <= Nadm && cumpleEsbeltez && (!apoyo || apoyo.cumple) };
  });
  caso.avisos = avisos;
  caso.notas = ['Use cargas de servicio sin mayorar. No incluye flexocompresión.',
    'El grupo lo asigna un ensayo o el manual de referencia. No se infiere de la especie.',
    'Esfuerzos admisibles según ONUDI, tabla 2. Clasificación y apoyos según la transcripción de Hoyos, UAGRM.'];
  return caso;
}

module.exports = { grupos, calcularMadera };
