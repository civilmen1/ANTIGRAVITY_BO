const { num, control: comparar } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { documentoColumna, estado } = require('./documentoColumna');
const { croquisAxial, elevacionCelosia } = require('./croquisAxial');
const { camposAxiales, formas, inicialAxial, ejemplos } = require('../ui/datosAxiales');
const { grupos } = require('../calc/madera');

const mayuscula = texto => texto.charAt(0).toUpperCase() + texto.slice(1);
const fmt = (v, dec = 1) => num(v, dec);

function esfuerzos(grupo) {
  const { fm, ft, fc, perpendicular, fv, Emin, Eprom } = grupos[grupo];
  return `Grupo ${grupo} · MPa · fc‖ ${fmt(fc, 2)} · fc⊥ ${fmt(perpendicular, 2)} · fm ${fmt(fm, 2)} · ft ${fmt(ft, 2)} · fv ${fmt(fv, 2)} · Emín ${fmt(Emin)} · Eprom ${fmt(Eprom)}`;
}

function filasAxiales(r) {
  const madera = !!r.clase;
  const filas = [
    [madera ? 'Nadm' : 'φPn', fmt(madera ? r.Nadm : r.phiPn), 'kN'],
    [madera ? 'N/Nadm' : 'Pu/φPn', fmt(r.relacion, 3)],
    ['Pandeo que controla', r.modo === 'torsion' ? 'Torsión' : 'Eje ' + r.modo.toUpperCase()],
    ['Área', fmt(r.area), 'mm²'], ['Radio X', fmt(r.rx), 'mm'], ['Radio Y', fmt(r.ry), 'mm'],
    ['Esbeltez X', fmt(r.esbeltezX)], ['Esbeltez Y', fmt(r.esbeltezY)],
    ['Peso por metro', fmt(r.peso), 'kg/m'], ['Peso total', fmt(r.pesoTotal), 'kg'],
  ];
  if (madera) return filas.filter(f => f[1] !== '—').concat([['Clase', mayuscula(r.clase)], ['λ crítica', fmt(r.esbeltezCritica)],
    ['Esfuerzo admisible fc', fmt(r.fcAdmisible, 2), 'MPa']]);
  filas.push(['Ix', fmt(r.Ix / 1e6, 4), '10⁶ mm⁴'], ['Iy', fmt(r.Iy / 1e6, 4), '10⁶ mm⁴'],
    ['Esbeltez modificada X', fmt(r.esbeltezModificadaX)], ['Esbeltez modificada Y', fmt(r.esbeltezModificadaY)],
    ['Fe', fmt(r.Fe), 'MPa'], ['Fcr', fmt(r.Fcr), 'MPa']);
  if (r.FeTorsion != null) filas.push(['Fe torsional', fmt(r.FeTorsion), 'MPa']);
  for (const c of r.caras ?? r.tramos ?? []) {
    const cara = 'Cara ' + c.eje.toUpperCase() + ' · ';
    filas.push([cara + 'paso', fmt(c.paso), 'mm'], [cara + 'longitud de barra', fmt(c.longitud), 'mm'],
      [cara + 'placa extrema mín.', fmt(c.placaExtrema), 'mm'], [cara + 'placa intermedia mín.', fmt(c.placaIntermedia), 'mm']);
  }
  return filas.filter(f => f[1] !== '—');
}

function controlesAxiales(d, r, paraMemoria = false) {
  const filas = [];
  function control(nombre, valor, limite, cumple, unidad = '') {
    filas.push(paraMemoria ? comparar(nombre, valor, limite, unidad, cumple)
      : [nombre, `${fmt(valor, 2)} · máx. ${fmt(limite, 2)} ${unidad}`, estado(cumple)]);
  }
  if (r.clase) {
    control('Compresión · UAGRM', d.N, r.Nadm, d.N <= r.Nadm, 'kN');
    control('Esbeltez · UAGRM', Math.max(r.esbeltezX, r.esbeltezY), r.esbeltezLimite, r.cumpleEsbeltez);
    if (r.apoyo) control('Apoyo · ONUDI', r.apoyo.esfuerzo, r.apoyo.admisible, r.apoyo.cumple, 'MPa');
  } else {
    for (const [k, p] of Object.entries(r.paredes)) control('B4.1a · ' + k, p.relacion, p.limite, p.cumple);
    control('Miembro · E.6', Math.max(r.esbeltezModificadaX, r.esbeltezModificadaY), 200, r.cumpleEsbeltez);
    if (r.esbeltezComponente != null) control('Componente · E.6.2', r.esbeltezComponente, r.limiteComponente, r.cumpleComponente);
    if (r.phiPn != null) control('Compresión · E.3/E.4', d.Pu, r.phiPn, d.Pu <= r.phiPn, 'kN');
    for (const c of r.caras || []) {
      const cara = 'E.6.2 · cara ' + c.eje.toUpperCase();
      control(cara + ' · esbeltez', c.esbeltez, c.limiteEsbeltez, c.esbeltez <= c.limiteEsbeltez);
      control(cara + ' · barra', c.fuerza, c.phiPn, c.fuerza <= c.phiPn, 'kN');
    }
  }
  return filas;
}

function memoriaAxialHtml(d, r, meta) {
  const tipo = d.forma ? 'acero-armada' : 'madera';
  const ejemplo = { Kx: 1, Ky: 1, Kz: 1, provisional: false, Fy: 250, union: 'soldada',
    ...(d.forma ? ejemplos[d.forma] : inicialAxial.madera) };
  const datos = Object.entries(d).map(([k, v]) => {
    const [nombre, unidad = ''] = camposAxiales[k];
    const valor = typeof v === 'boolean' ? (v ? 'Sí' : 'No') : formas[v] || mayuscula(String(v).replaceAll('-', ' '));
    return [k === 'ancho' && d.altura ? 'Distancia entre dorsos' : nombre, valor, unidad,
      ejemplo[k] === v ? 'Por defecto · ejemplo FRAVA Columna' : 'Ingresado'];
  });
  const entrada = '<h3>Datos generales</h3>' + tablaVial(datos, ['Dato', 'Valor', 'Unidad', 'Origen'])
    + '<figure style="max-width:320px;margin:auto">' + croquisAxial(d) + '</figure>';
  const metodo = d.forma ? [
    d.celosia && 'La memoria usa el paso teórico del ángulo ingresado. En la lámina se divide la luz entre placas en un número entero de tramos redondeado hacia arriba y se ajustan el paso y el ángulo.',
    'Las inercias se expresan en millones de mm⁴. El peso longitudinal considera una densidad de 7850 kg/m³.',
    'Tabla B4.1a, pp. 64–65. Se compara la relación ancho/espesor de cada pared con λr. Si la supera se omite la resistencia.',
    'E.3 y E.4, pp. 82–85. E = 200000 MPa. r = √(I/A), λ = KL/r, Fe = π²E/λ². Se usa el menor Fe.',
    d.Kz && 'I soldada, E4-4. Fe,t = [π²ECw/(Kz L)² + GJ]/(Ix + Iy), G = 77200 MPa.',
    'Para Fy/Fe ≤ 2.25 se usa Fcr = Fy·0.658^(Fy/Fe). En otro caso Fcr = 0.877 Fe. φPn = 0.90 Fcr A/1000 en kN.',
    'E.6, pp. 86–91. El cortante de celosía es el 2 % de φPn repartido entre dos caras paralelas.',
    d.celosia && 'E6-1 y E6-2. Con q = paso/ri, para apriete normal λm = √(λ² + q²). Con soldadura o pretensado se conserva λ hasta q = 40 y luego λm = √(λ² + (0.86q)²). Se exige q ≤ 0.75 λm máxima.',
    d.celosia && 'E.6.2 g, h. Longitud de barra = distancia entre líneas/sen θ. En doble se toma el 70 % para pandeo y se reparte la fuerza entre dos diagonales. Radio = espesor/√12.',
  ] : [
    esfuerzos(d.grupo), 'ONUDI, tabla 2, p. 46 (ININVI NTE 101, 1988). De kgf/cm² a MPa se multiplica por 0.0980665.',
    'Hoyos, UAGRM. λ = máx(Kx Lx/rx, Ky Ly/ry), r = lado/√12 o D/4. λc = 2.22√(Emín/fc‖).',
    'Hasta λ = 34.64 se usa fc = fc‖. Luego hasta λc, fc = fc‖[1 − (λ/λc)⁴/3]. Para columna larga, fc = π²Emín/(3λ²).',
    'Nadm = fc A/1000 en kN. Para apoyo sobre madera se verifica 1000 N/área de apoyo ≤ fc⊥.',
    r.pesoTotal == null && 'El peso total requiere densidad y longitud física de la pieza.',
  ];
  const detalle = (r.caras ?? r.tramos ?? []).map(c => '<figure style="max-width:320px;margin:auto">' + elevacionCelosia(d, c) + '</figure>').join('');
  return documentoColumna(tipo, d, r, meta, metodo, filasAxiales(r), detalle, controlesAxiales(d, r, true),
    d.forma ? 'APNB 1225004-1 · anteproyecto de estructuras de acero' : 'Madera · esfuerzos admisibles con cargas de servicio', entrada);
}

module.exports = { esfuerzos, filasAxiales, controlesAxiales, memoriaAxialHtml };
