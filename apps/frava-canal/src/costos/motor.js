// FHWA-SA-98-079, pp. 4–5 y 12–13. Los importes se expresan a precios constantes.
const notas = [
  'Usar precios constantes con tasa real, sin mezclarlos con precios corrientes (p. 5).',
  'Los costos ya gastados no entran en el análisis (p. 13).',
  'Los precios y la tasa son datos del proyectista.',
];
const texto = x => typeof x === 'string' && x.trim();
const importe = x => Number.isFinite(x) && x >= 0;
const positivo = x => importe(x) && x > 0;
const cantidad = (p, area) => p.espesor == null ? p.cantidad : area * p.espesor / 100;

function validar(d, espesores) {
  const errores = [];
  const error = mensaje => errores.push('Comparación económica no realizada · ' + mensaje);
  const { periodo: n, tasa, tasaMin, tasaMax, precios, alternativas } = d;
  if (!Number.isInteger(n) || n < 1 || n > 100) error('Período entero de 1 a 100 años.');
  if (!importe(tasa) || tasa > 30) error('Tasa real de 0 a 30 %.');
  else if (!importe(tasaMin) || !importe(tasaMax) || tasaMin >= tasaMax || tasaMin > tasa || tasaMax < tasa)
    error('El intervalo de sensibilidad debe contener la tasa y tener amplitud positiva.');
  if (espesores && d.area != null && !positivo(d.area)) error('El área debe ser positiva.');
  if (!texto(d.fuenteTasa)) error('Indica la fuente de la tasa.');
  for (const k of ['moneda', 'fecha', 'fuente']) if (!texto(precios?.[k])) error('Indica la ' + k + ' de los precios.');
  if (!Array.isArray(alternativas) || alternativas.length < 2 || alternativas.length > 6) {
    error('Se requieren al menos dos alternativas y como máximo seis.');
    return errores;
  }
  const nombres = new Set();
  alternativas.forEach((a, i) => {
    const nombre = texto(a?.nombre);
    const falta = mensaje => error((nombre || 'Alternativa ' + (i + 1)) + ' · ' + mensaje);
    if (!nombre || nombres.has(nombre.toLowerCase())) falta('Indica un nombre único.');
    if (!a) return;
    nombres.add(nombre && nombre.toLowerCase());
    if (typeof a.cumple !== 'boolean') falta('Indica si cumple el nivel de servicio.');
    if (a.partidas == null) {
      if (!importe(a.inversion)) falta('Indica la inversión inicial.');
    } else if (a.inversion != null || !Array.isArray(a.partidas) || !a.partidas.length) {
      falta('Usa inversión directa o una lista de partidas.');
    } else a.partidas.forEach((p, j) => {
      const fila = 'Partida ' + (j + 1) + ' · ';
      if (!texto(p?.concepto)) falta(fila + 'falta el concepto.');
      if (!importe(p?.precio)) falta(fila + 'indica un precio no negativo.');
      if (p?.espesor != null) {
        if (!espesores) return falta(fila + 'indica cantidad y unidad.');
        if (d.area == null) falta(fila + 'indica el área en m².');
        if (!positivo(p.espesor)) falta(fila + 'espesor inválido.');
      } else if (!positivo(p?.cantidad) || !texto(p?.unidad)) falta(fila + 'revisa cantidad y unidad.');
    });
    if (!importe(a.mantenimiento ?? 0)) falta('Mantenimiento anual inválido.');
    if (!importe(a.usuarioInicial ?? 0)) falta('Costo inicial del usuario inválido.');
    if (!Array.isArray(a.intervenciones ?? [])) return falta('Revisa las intervenciones.');
    a.intervenciones?.forEach((x, j) => {
      const fila = 'Intervención ' + (j + 1) + ' · ';
      if (!texto(x?.concepto)) falta(fila + 'falta el concepto.');
      if (!Number.isInteger(x?.anio) || x.anio < 1 || x.anio >= n) falta(fila + 'año fuera del período.');
      if (!importe(x?.costo)) falta(fila + 'indica un costo no negativo.');
      if (!importe(x?.usuario ?? 0)) falta(fila + 'costo del usuario inválido.');
      if (x?.vida != null && !positivo(x.vida)) falta(fila + 'vida inválida.');
    });
  });
  return errores;
}

const factor = (tasa, k) => (1 + tasa / 100) ** -k;
const anualidad = (tasa, n) => tasa === 0 ? n : -Math.expm1(-n * Math.log1p(tasa / 100)) / (tasa / 100);

function evaluar(a, n, tasa) {
  const anual = anualidad(tasa, n);
  let VP = 0, VPusuario = 0;
  for (const x of a.flujo) {
    const f = x.anio === 'anual' ? anual : factor(tasa, x.anio);
    VP += x.costo * f;
    VPusuario += x.usuario * f;
  }
  return { VP, VPusuario, VPtotal: VP + VPusuario, CAUE: VP / anual };
}

function alternativa(a, d, avisos, avisoAlternativa) {
  const { periodo: n, tasa } = d;
  const inversion = a.inversion ?? a.partidas.reduce((s, p) => s + cantidad(p, d.area) * p.precio, 0);
  const intervenciones = [...(a.intervenciones ?? [])].sort((x, y) => x.anio - y.anio);
  const ultima = intervenciones.filter(x => x.vida != null).at(-1);
  const restante = ultima ? Math.max(0, ultima.vida - (n - ultima.anio)) : 0;
  const residual = ultima ? ultima.costo * (restante / ultima.vida) : 0;
  avisoAlternativa?.(a, avisos);
  if (ultima && ultima.anio + ultima.vida < n) avisos.push(a.nombre + ' deja de dar el mismo servicio antes del final del período.');
  const flujo = [
    { anio: 0, concepto: 'Inversión', costo: inversion, usuario: a.usuarioInicial ?? 0 },
    { anio: 'anual', concepto: 'Mantenimiento', costo: a.mantenimiento ?? 0, usuario: 0 },
    ...intervenciones.map(x => ({ ...x, usuario: x.usuario ?? 0 })),
    { anio: n, concepto: 'Residual', costo: -residual, usuario: 0 },
  ].map(x => ({ ...x, factor: x.anio === 'anual' ? anualidad(tasa, n) : factor(tasa, x.anio) }));
  return { nombre: a.nombre, cumple: a.cumple, inversion, residual, flujo, ...evaluar({ flujo }, n, tasa) };
}

function escenario(alternativas, n, tasa) {
  const valores = alternativas.map(a => evaluar(a, n, tasa));
  const indices = alternativas.flatMap((a, i) => a.cumple ? [i] : []);
  const ordenar = clave => [...indices].sort((i, j) => valores[i][clave] - valores[j][clave]);
  const orden = ordenar('VP');
  return { tasa, VP: valores.map(v => v.VP), VPtotal: valores.map(v => v.VPtotal),
    orden, elegida: orden[0] ?? null, elegidaTotal: ordenar('VPtotal')[0] ?? null };
}

// En x = 1/(1+i), la diferencia entre dos flujos es un polinomio.
// Las raíces de su derivada separan tramos monótonos, incluso con cruces muy próximos.
function raices(c, lo, hi) {
  const primer = c.findIndex(v => v !== 0);
  if (primer < 0) return [];
  c = c.slice(primer);
  if (!c.some(v => Math.sign(v) === -Math.sign(c[0]))) return [];
  const valor = x => c.reduceRight((s, v) => s * x + v, 0);
  const limites = [lo, ...raices(c.slice(1).map((v, i) => v * (i + 1)), lo, hi), hi];
  const ceros = [];
  for (let j = 1; j < limites.length; j++) {
    let a = limites[j - 1], b = limites[j];
    const signo = Math.sign(valor(a));
    if (!signo || signo === Math.sign(valor(b))) continue;
    for (let k = 0; k < 52; k++) {
      const medio = (a + b) / 2;
      if (Math.sign(valor(medio)) === signo) a = medio;
      else b = medio;
    }
    ceros.push(b);
  }
  return ceros;
}

function cruces(alternativas, d, total) {
  const { periodo: n, tasaMin: min, tasaMax: max } = d;
  const flujos = alternativas.filter(a => a.cumple).map(a => {
    const c = Array(n + 1).fill(a.flujo[1].costo);
    c[0] = 0;
    for (const x of a.flujo) if (x.anio !== 'anual') c[x.anio] += x.costo + (total ? x.usuario : 0);
    return c;
  });
  const puntos = [min, max];
  flujos.forEach((c, i) => {
    for (const otro of flujos.slice(0, i)) {
      for (const x of raices(c.map((v, j) => v - otro[j]), factor(max, 1), factor(min, 1)))
        puntos.push(Math.max(min, Math.min(max, 100 * (1 / x - 1))));
    }
  });
  puntos.sort((a, b) => a - b);
  const mejor = t => escenario(alternativas, n, t)[total ? 'elegidaTotal' : 'elegida'];
  let de = mejor(min);
  const cambios = [];
  puntos.forEach((tasa, i) => {
    if (puntos[i + 1] - tasa < 1e-9) return;
    const a = mejor((tasa + (puntos[i + 1] ?? tasa)) / 2);
    if (a !== de) cambios.push({ tasa, de, a });
    de = a;
  });
  return cambios;
}

function calcularCostos(datos, config) {
  const { tasa, periodo: n, tasaMin = Math.max(0, tasa - 3), tasaMax = tasa + 3 } = datos ?? {};
  const d = { ...datos, tasaMin, tasaMax };
  const errores = validar(d, config.espesores), avisos = config.avisos(d, !errores.length);
  if (errores.length) return { ok: false, errores, avisos, notas, resultado: null };
  const alternativas = d.alternativas.map(a => alternativa(a, d, avisos, config.avisoAlternativa));
  for (const a of alternativas) {
    if (![a.VP, a.VPtotal, a.CAUE].every(Number.isFinite))
      errores.push('Comparación económica no realizada · ' + a.nombre + ' · importes fuera de rango.');
  }
  if (errores.length) return { ok: false, errores, avisos, notas, resultado: null };
  const { orden, elegida, elegidaTotal } = escenario(alternativas, n, tasa);
  const sensibilidad = Array.from({ length: 5 }, (_, i) => escenario(alternativas, n, tasaMin + (tasaMax - tasaMin) * i / 4));
  const cambios = cruces(alternativas, d, false), cambiosTotal = cruces(alternativas, d, true);
  if (!orden.length) avisos.push('Ninguna alternativa cumple el nivel de servicio exigido.');
  if (orden.length === 1) avisos.push('Solo una alternativa cumple el nivel de servicio exigido.');
  alternativas.forEach((a, i) => {
    for (const b of alternativas.slice(0, i)) if (Math.abs(a.VP - b.VP) < 1e-8)
      avisos.push(a.nombre + ' y ' + b.nombre + ' tienen el mismo costo en valor presente.');
  });
  const decision = [];
  if (elegida !== elegidaTotal) decision.push('Con los costos del usuario se elegiría «' + alternativas[elegidaTotal].nombre + '».');
  const conUsuario = alternativas.some(a => a.VPusuario > 0);
  for (const lista of conUsuario ? [cambios, cambiosTotal] : [cambios]) for (const c of lista)
    decision.push((lista === cambios ? 'La elección' : 'La elección con costos del usuario') + ' cambia de «' +
      alternativas[c.de].nombre + '» a «' + alternativas[c.a].nombre + '» al ' + c.tasa.toFixed(2) + ' %.');
  avisos.push(...decision);
  const resultado = { alternativas, orden, elegida, elegidaTotal, sensibilidad, cambios, cambiosTotal, decision, avisos, notas };
  return { ok: true, errores, avisos, notas, resultado };
}
module.exports = { calcularCostos, cantidad, escenario };
