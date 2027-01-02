const { enCm } = require('../../../frava-canal/src/draw/numero');
const { filasCuantia } = require('./cuantiasLosa');
const { deDetalle, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { franjas } = require('../calc/notas');
const { controlLosa, documentoLosa, controlFlexion } = require('./documentoLosa');

// Ficha §2.2. El lado largo es horizontal. Orden de los trazos en sentido horario.
const { bordes, capasEsquina } = require('../calc/panel');
const leyenda = 'Trazo grueso = borde continuo. Trazo fino = borde discontinuo.';
function esquemaBordes(caso) {
  const caminos = ['M5 5 H85', 'M85 5 V55', 'M85 55 H5', 'M5 55 V5'];
  const trazos = caminos.map((d, i) =>
    `<path d="${d}" stroke-width="${bordes[caso].includes('NESO'[i]) ? 6 : 1.5}"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="90" height="60" viewBox="0 0 90 60" stroke="#0E1B26" stroke-linecap="square">${trazos.join('')}</svg>`;
}

function resumenPanel(d, r) {
  const filas = [
    ['Relación de luces m', num(r.m)], ['Peso propio', num(r.pesoPropio, 2), 'kN/m²'],
    ['Carga muerta mayorada qDu', num(r.qDu, 2), 'kN/m²'], ['Carga viva mayorada qLu', num(r.qLu, 2), 'kN/m²'],
    ['Carga total mayorada qu', num(r.qu, 2), 'kN/m²'], ['Acero mínimo', num(r.AsMin, 0), 'mm²/m'],
  ];
  const controles = [deDetalle(controlLosa('Espesor · C.9-13', d.h, r.hMinimo, 'mm', r.cumpleEspesor, true, 2, 'h ≥ ' + num(r.hMinimo, 2) + ' mm'))];
  for (const [k, nombre] of Object.entries(franjas)) {
    const f = r.armado[k];
    filas.push(['Momento ' + nombre, num(f?.M, 2), 'kN·m/m'], ['Acero ' + nombre, num(f?.As, 0), 'mm²/m'],
      ['Separación ' + nombre, enCm(f?.s), 'cm']);
    if (f) controles.push(controlFlexion(nombre, f, 'kN·m/m'), ...filasCuantia(nombre, d, r, f));
  }
  const e = r.esquinas;
  if (e) {
    filas.push(['Esquinas exteriores', e.cuales.join(', '), ''], ['Momento de esquina', num(e.M), 'kN·m/m'],
      ['Lado del refuerzo de esquina', num(e.lado), 'm']);
    for (const [k, nombre] of Object.entries(capasEsquina)) {
      const f = e[k];
      filas.push(f.s ? ['Separación · ' + nombre, enCm(f.s), 'cm'] :
        [nombre, f.AsProvisto != null ? 'Bastan las barras del panel' : 'Sin armado viable', '']);
      controles.push(controlFlexion(nombre, f, 'kN·m/m', 0.004), ...filasCuantia(nombre, d, r, f));
    }
  }
  const c = r.cortante;
  for (const [luz, vu, vc] of [['corta', c.Vua, c.phiVca], ['larga', c.Vub, c.phiVcb]]) {
    filas.push(['Cortante en la luz ' + luz + ' Vu', num(vu, 1), 'kN/m'],
      ['Resistencia a cortante en la luz ' + luz + ' φVc', num(vc, 1), 'kN/m']);
    controles.push(controlLosa('Cortante en la luz ' + luz + ' · C.11-3', vu, vc, 'kN/m', vu <= vc, false, 2, 'Vu ≤ ' + num(vc, 2) + ' kN/m'));
  }
  filas.push(['Carga sobre cada viga larga', num(r.cargaVigaLarga, 2), 'kN/m'],
    ['Carga sobre cada viga corta', num(r.cargaVigaCorta, 2), 'kN/m'], ['Espesor mínimo', num(r.hMinimo, 0), 'mm']);
  return { filas, controles };
}

function memoriaPanelHtml(d, r, meta) {
  const esquema = `<figure>${esquemaBordes(d.caso)}<figcaption>Caso ${d.caso} · lb horizontal, la vertical. ${leyenda}</figcaption></figure>`;
  const pares = [['CaNeg', 'CbNeg'], ['CaPosD', 'CbPosD'], ['CaPosL', 'CbPosL'], ['qa', 'qb']];
  const tablas = tablaVial(pares.map(([a, b], i) => ['C.13.9-' + (i + 1),
    a + ' = ' + num(r.coeficientes[a], 6), b + ' = ' + num(r.coeficientes[b], 6)]),
  ['Tabla NSR-10', 'Luz corta', 'Luz larga']);
  return documentoLosa('panel', d, r, meta, resumenPanel(d, r), [
    'Método 3 · C.13.9, pp. 283–289. Losa maciza sobre cuatro apoyos rígidos. m = la/lb entre 0.5 y 1, con interpolación lineal entre filas. En a cuentan los bordes largos y en b los cortos.',
    'C.9-2, p. 133. Peso propio = γ·h/1000 con h en mm. qDu = factorMuerta·(peso propio + carga muerta adicional), qLu = factorViva·carga viva, qu = qDu + qLu.',
    'C.13-8 y C.13-9. En cada dirección, M− = Cneg·qu·l² y M+ = (CposD·qDu + CposL·qLu)·l². En borde discontinuo M− = M+/3 (C.13.9.4).',
    'C.7.12, p. 116 y C.13.3, p. 263. b = 1000 mm. Capa exterior corta dA = h − recubrimiento − Ø/2, dB = dA − Ø. As mín = ρbh, con ρ = 0.002 si fy < 420 MPa y max(0.0014, 0.0018·420/fy) en otro caso.',
    'Flexión · ficha §8.6 y C.9.3.2, pp. 135–137. a = As·fy/(0.85·f’c·b), Mn = As·fy·(d − a/2)/10⁶. Se obtiene As requerido con 0.90·Mn = M y se adopta al menos As mín.',
    'Con h y Ø en mm, s = min(100·πØ²/(4As), 2h/10, 45) cm, hacia abajo al cm entero. Con As provisto = 100·πØ²/(4s) se revisan φMn ≥ M y εt ≥ 0.004.',
    ...(r.esquinas ? [
      'C.13.3.6 y C.13.3.6.1, p. 264. En cada esquina exterior se toma el mayor momento positivo del panel en las cuatro capas.',
      'C.13.3.6.3 y C.13.3.6.4, p. 264. En un cuadrado de lado lb/5 se disponen barras paralelas a ambos bordes. La norma también admite barras diagonales.',
      'CR13.3.6. Abajo se descuenta el acero continuo del panel y se verifica la suma. Arriba no se descuenta el refuerzo de borde porque su extensión es variable.',
    ] : []),
    'C.13.9.9–10 y C.11-3. Vua = qa·qu·la/2, Vub = qb·qu·lb/2. φVc = 0.75·0.17·min(√f’c, 8.3)·d en kN/m. Por panel, viga larga = Vua y viga corta = max(Vub, qu·la/3).',
    'C.9.5.3, pp. 143–145, C.9-13. Para αfm > 2, h mín = max(90, 1000·lb·(0.8 + fy/1400)/(36 + 9·lb/la)) mm.',
  ], esquema, tablas);
}

module.exports = { esquemaBordes, leyenda, resumenPanel, memoriaPanelHtml };
