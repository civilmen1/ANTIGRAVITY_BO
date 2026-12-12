const { ROTULO } = require('../calc/sanitario');

function identificadores(elementos) {
  const usados = new Set();
  return new Map(elementos.map(({ id }) => {
    const base = String(id).replace(/[^a-zA-Z0-9_-]/g, '_') || 'ID';
    let nombre = base.slice(0, 31);
    for (let i = 2; usados.has(nombre.toUpperCase()); i++) {
      const sufijo = `_${i}`;
      nombre = base.slice(0, 31 - sufijo.length) + sufijo;
    }
    usados.add(nombre.toUpperCase());
    return [id, nombre];
  }));
}

const numero = (valor) => valor.toFixed(9).replace(/\.?0+$/, '');

function redSwmmInp(r, meta = {}) {
  if (!r.ok) throw new RangeError('Se requiere una red sanitaria calculada');
  const nodos = new Map(r.camaras.map((c) => [c.id, c]));
  const salidas = new Map(r.tramos.map((t) => [t.a, t]));
  const descarga = r.camaras.find((c) => !salidas.has(c.id));
  const llegadas = r.tramos.filter((t) => t.b === descarga.id);
  // SWMM exige exactamente un enlace en la descarga libre. Si confluyen varios,
  // la cámara conserva su geometría y se agrega un conducto de frontera corto.
  const frontera = llegadas.length > 1;
  const nodoFrontera = Symbol('Descarga libre');
  const tramoFrontera = Symbol('Conducto de frontera');
  const idNodo = identificadores([...r.camaras, ...(frontera ? [{ id: nodoFrontera }] : [])]);
  const idTramo = identificadores([...r.tramos, ...(frontera ? [{ id: tramoFrontera }] : [])]);
  const proyecto = String(meta.proyecto || 'Sistema de alcantarillado sanitario').replace(/[\r\n;\[\]]/g, ' ');
  const secciones = {
    TITLE: [proyecto, '; FRAVA Agua | EPA/600/R-22/030', `; ${ROTULO}`],
    OPTIONS: [
      'FLOW_UNITS LPS', 'INFILTRATION HORTON', 'FLOW_ROUTING DYNWAVE', 'LINK_OFFSETS DEPTH',
      'START_DATE 01/01/2026', 'END_DATE 01/01/2026', 'START_TIME 00:00:00', 'END_TIME 01:00:00',
      'REPORT_STEP 00:01:00', 'WET_STEP 00:01:00', 'DRY_STEP 00:05:00', 'ROUTING_STEP 00:00:01',
    ],
    JUNCTIONS: [],
    OUTFALLS: [],
    CONDUITS: r.tramos.map((t) => [
      idTramo.get(t.id), idNodo.get(t.a), idNodo.get(t.b), numero(t.L), '0.013',
      numero(Math.max(0, t.fondoA - nodos.get(t.a).fondo)),
      numero(Math.max(0, t.fondoB - nodos.get(t.b).fondo)), 0, 0,
    ].join(' ')),
    XSECTIONS: r.tramos.map((t) => `${idTramo.get(t.id)} CIRCULAR ${numero(t.D)} 0 0 0 1`),
    DWF: [],
    COORDINATES: [],
  };
  for (const c of r.camaras) {
    const id = idNodo.get(c.id);
    const salida = salidas.get(c.id);
    if (salida || frontera) secciones.JUNCTIONS.push(`${id} ${numero(c.fondo)} ${numero(c.profundidad)} 0 0 0`);
    else secciones.OUTFALLS.push(`${id} ${numero(c.fondo)} FREE NO`);
    const aporte = (c.descarga ?? 0) + r.caudales.qDistribuido * (salida?.L ?? 0);
    if (aporte > 0) secciones.DWF.push(`${id} FLOW ${numero(aporte)}`);
    secciones.COORDINATES.push(`${id} ${numero(c.x)} ${numero(c.y)}`);
  }
  if (frontera) {
    const nodo = idNodo.get(nodoFrontera);
    const tramo = idTramo.get(tramoFrontera);
    const diametro = Math.max(1, Math.hypot(...llegadas.map((t) => t.D)));
    secciones.TITLE.push('; La descarga libre se conecta mediante un conducto de frontera de 1 m al 1 %.');
    secciones.OUTFALLS.push(`${nodo} ${numero(descarga.fondo - 0.01)} FREE NO`);
    secciones.CONDUITS.push(`${tramo} ${idNodo.get(descarga.id)} ${nodo} 1 0.013 0 0 0 0`);
    secciones.XSECTIONS.push(`${tramo} CIRCULAR ${numero(diametro)} 0 0 0 1`);
    secciones.COORDINATES.push(`${nodo} ${numero(descarga.x + 1)} ${numero(descarga.y)}`);
  }
  // SWMM 5.2 termina al final del archivo y rechaza [END] como encabezado.
  return Object.entries(secciones).map(([nombre, filas]) => [`[${nombre}]`, ...filas].join('\n')).join('\n\n') + '\n\n; [END]\n';
}

module.exports = { redSwmmInp };
