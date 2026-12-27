// Contrato y validador de los mapas de isovalores por app (tareas 172 en adelante). Lo mantiene Claude; Codex no lo modifica.
// node tools/validar_mapas.js muro columna …
// Cada fila de MAPAS dice qué se calcula (valor), en función de qué dos datos (x, y) y cuál es la isolínea límite.
// El validador recalcula puntos de la malla con el motor de la app y los compara con el mapa.
const path = require('node:path');
const raiz = path.resolve(__dirname, '../apps');
const de = (app, r) => require(path.join(raiz, `frava-${app}/src/${r}`));
const mayor = (...v) => Math.max(...v.filter((x) => x != null));

// Uso de estabilidad de muros: el que más se acerca a su límite, estático y sísmico. Vale 1.00 en el límite.
const usoMuro = (r, d) => mayor(...[['estatico', ''], ['sismo', 'Sismo']].filter(([k]) => r[k]).map(([k, s]) => {
  const e = r[k], l = (n, v) => d[n + s] ?? v;
  return mayor(l('fsVuelco', s ? 1.5 : 2) / e.FSv, l('fsDeslizamiento', s ? 1.1 : 1.5) / e.FSd,
    Math.abs(e.e) / (e.base ?? d.anchoBase) / l('excentricidad', s ? 1 / 4 : 1 / 6), e.sigmaMax / (s ? d.qadmSismo ?? d.qadm : d.qadm));
}));
const conBase = (d) => ({ ...d, anchoBase: d.B ?? d.hiladas[0].ancho });
const franjas = (r) => Object.values(r).filter(Boolean);

const MAPAS = {
  muro: {
    voladizo: [
      { id: 'uso', x: 'B', y: 'H', valor: (r, d) => usoMuro(r, conBase(d)), limite: 1 },
      { id: 'deslizamiento', x: 'phi', y: 'mu', valor: (r) => r.estatico.FSd, limite: (d) => d.fsDeslizamiento },
    ],
    gravedad: [
      { id: 'uso', x: 'B', y: 'H', valor: (r, d) => usoMuro(r, conBase(d)), limite: 1 },
      { id: 'deslizamiento', x: 'phi', y: 'mu', valor: (r) => r.estatico.FSd, limite: (d) => d.fsDeslizamiento },
    ],
    gavion: [
      { id: 'uso', x: 'alfa', y: 'q', valor: (r, d) => usoMuro(r, conBase(d)), limite: 1 },
      { id: 'deslizamiento', x: 'phi', y: 'mu', valor: (r) => r.estatico.FSd, limite: (d) => d.fsDeslizamiento },
    ],
    armado: [
      { id: 'acero', x: 'espesorBase', y: 'H', valor: (r) => r.pantalla.As },
      { id: 'cortante', x: 'espesorZapata', y: 'H', valor: (r) => mayor(r.puntera.Vu / r.puntera.phiVc, r.talonZapata.Vu / r.talonZapata.phiVc), limite: 1 },
    ],
    talud: [
      { id: 'centros', campo: true, limite: (d) => d.fsMinimo },
      { id: 'resistencia', x: 'c', y: 'phi', circulo: true, valor: (r) => r.FS, limite: (d) => d.fsMinimo },
    ],
  },
  columna: {
    diagrama: [{ id: 'interaccion', x: 'Mux', y: 'Pu', motor: 'verificar', valor: (r) => r.relacion, limite: 1 }],
    verificar: [
      { id: 'interaccion', x: 'Mux', y: 'Pu', valor: (r) => r.relacion, limite: 1 },
      { id: 'biaxial', x: 'Mux', y: 'Muy', valor: (r) => r.relacion, limite: 1 },
    ],
    esbeltez: [{ id: 'amplificacion', x: 'Pu', y: 'lu', valor: (r) => r.delta, limite: 1.4 }],
    transversal: [{ id: 'separacion', x: 'diametroLongitudinal', y: 'diametroTransversal', valor: (r) => r.separacionMaxima, limite: (d) => d.separacion }],
    'acero-armada': [{ id: 'uso', x: 'Pu', y: 'L', valor: (r) => r.relacion, limite: 1 }],
    madera: [{ id: 'uso', x: 'N', y: 'Lx', valor: (r) => r.relacion, limite: 1 }],
  },
  viga: {
    flexion: [{ id: 'acero', x: 'Mu', y: 'h', valor: (r) => r.AsReq }],
    cortante: [{ id: 'estribos', x: 'Vu', y: 'h', valor: (r) => r.Vs }],
    flecha: [{ id: 'flecha', x: 'L', y: 'h', valor: (r) => mayor(r.flechaViva / r.limiteViva, r.flechaTotal / r.limiteTotal), limite: 1 }],
    flexionT: [{ id: 'acero', x: 'Mu', y: 'h', valor: (r) => r.AsReq }],
    flechaT: [{ id: 'flecha', x: 'L', y: 'h', valor: (r) => mayor(r.flechaViva / r.limiteViva, r.flechaTotal / r.limiteTotal), limite: 1 }],
    alternativas: [{ id: 'altura', x: 'L', y: 'wL', valor: (r) => Math.min(...r.filas.filter((f) => f.estado === 'cumple').map((f) => f.h)) }],
  },
  losa: {
    panel: [
      { id: 'acero', x: 'la', y: 'cargaViva', valor: (r) => mayor(...franjas(r.armado).map((f) => f.AsReq)) },
      { id: 'espesor', x: 'la', y: 'h', valor: (r, d) => mayor(r.hMinimo / d.h, r.cortante.Vua / r.cortante.phiVca, r.cortante.Vub / r.cortante.phiVcb), limite: 1 },
    ],
    directo: [{ id: 'momento', x: 'ln', y: 'qu', valor: (r) => r.Mo }],
    unaDireccion: [
      { id: 'acero', x: 'ln', y: 'cargaViva', valor: (r) => mayor(...franjas(r.franjas).map((f) => f.AsReq)) },
      { id: 'espesor', x: 'ln', y: 'h', valor: (r, d) => mayor(r.hMinimo / d.h, r.Vu / r.phiVc), limite: 1 },
    ],
    nervada: [
      { id: 'acero', x: 'ln', y: 'cargaViva', valor: (r) => mayor(...franjas(r.nervio).map((f) => f.AsReq)) },
      { id: 'espesor', x: 'ln', y: 'h', valor: (r, d) => mayor(r.hMinimo / d.h, r.Vu / r.phiVc), limite: 1 },
    ],
    vigueta: [{ id: 'momento', x: 'ln', y: 'cargaViva', valor: (r) => r.Mu, limite: (d, r) => r.momentoSerie }],
  },
  pavimento: {
    transito: [{ id: 'ejes', x: 'anios', y: 'crecimiento', valor: (r) => r.W18 }],
    flexible: [{ id: 'numeroEstructural', x: 'W18', y: 'Mr', valor: (r) => r.SN3, limite: (d, r) => r.SNtotal }],
    rigido: [{ id: 'espesor', x: 'W18', y: 'Sc', valor: (r) => r.Dreq, limite: (d, r) => r.D }],
    pca: [{ id: 'consumo', x: 'k', y: 'h', valor: (r) => mayor(r.fatiga, r.erosion), limite: 100, prepara: (d, r) => ({ ...d, modo: 'verificar', h: r.h }) }],
    losa: [
      { id: 'esfuerzo', x: 'k', y: 'h', valor: (r) => mayor(r.borde.sigma, r.esquina.sigma, r.interior.sigma) / 1000 },
      { id: 'deflexion', x: 'k', y: 'h', valor: (r) => r.esquina.delta },
    ],
    juntas: [{ id: 'abertura', x: 'L', y: 'dT', valor: (r) => r.abertura }],
    pasadores: [{ id: 'aplastamiento', x: 'k', y: 'P', valor: (r) => r.esfuerzo, limite: (d, r) => r.admisible }],
    amarre: [{ id: 'acero', x: 'W', y: 'h', valor: (r) => r.Ar }],
    piso: [{ id: 'uso', x: 'k', y: 'h', valor: (r) => r.relacionMaxima, limite: 1 }],
  },
  vial: {
    cajon: [
      { id: 'carga', x: 'B', y: 'Q', valor: (r) => r.HW, limite: (d) => d.HWadm },
      { id: 'velocidad', x: 'S', y: 'Q', valor: (r) => r.vSalida, limite: (d) => d.vAdm },
    ],
    cuneta: [
      { id: 'tirante', x: 'SL', y: 'Q', valor: (r) => r.y, limite: (d) => d.h },
      { id: 'velocidad', x: 'SL', y: 'Q', valor: (r) => r.V },
    ],
    estructura: [{ id: 'corte', x: 'relleno', y: 'espesorLosaSuperior', valor: (r) => mayor(...Object.values(r.elementos).filter((e) => e.phiVc).map((e) => e.Vu / e.phiVc)), limite: 1 }],
  },
};

const motores = {
  muro: () => ({ ...Object.fromEntries(['Voladizo', 'Gravedad', 'Gavion', 'Talud', 'Armado'].map((n) => [n.toLowerCase(), de('muro', 'calc/' + n.toLowerCase())['calcular' + n]])), circulo: de('muro', 'calc/talud').calcularCirculo }),
  columna: () => ({ diagrama: de('columna', 'calc/diagrama').calcularDiagrama, verificar: de('columna', 'calc/verificar').verificarColumna, esbeltez: de('columna', 'calc/esbeltez').calcularEsbeltez,
    transversal: de('columna', 'calc/transversal').calcularTransversal, 'acero-armada': de('columna', 'calc/compresionAcero').calcularAcero, madera: de('columna', 'calc/madera').calcularMadera }),
  viga: () => Object.fromEntries(['flexion', 'cortante', 'flecha', 'flexionT', 'flechaT', 'alternativas'].map((n) => [n, de('viga', 'calc/' + n)['calcular' + n[0].toUpperCase() + n.slice(1)]])),
  losa: () => Object.fromEntries(['panel', 'directo', 'unaDireccion', 'nervada', 'vigueta'].map((n) => [n, de('losa', 'calc/' + n)['calcular' + n[0].toUpperCase() + n.slice(1)]])),
  pavimento: () => Object.fromEntries(['transito', 'flexible', 'rigido', 'pca', 'losa', 'juntas', 'pasadores', 'amarre', 'piso'].map((n) => [n, de('pavimento', 'calc/' + n)['calcular' + n[0].toUpperCase() + n.slice(1)]])),
  vial: () => ({ cajon: de('vial', 'calc/cajonHidraulica').calcularCajonHidraulica, cuneta: de('vial', 'calc/cuneta').calcularCuneta, estructura: de('vial', 'calc/cajonEstructura').calcularCajonEstructura }),
};
const casos = {
  muro: (t) => { const d = de('muro', 'ui/datos'); return t === 'armado' ? d.calcular(t, d.inicial.armado, de('muro', 'calc/armado').calcularArmado) : d.calcular(t, d.inicial[t]); },
  columna: (t) => { const d = de('columna', 'ui/datos'); return d.calcular(t, t === 'verificar' ? { ...d.inicial.verificar, Muy: 40 } : d.inicial[t]); },
  viga: (t) => { const d = de('viga', 'ui/datos'); return d.calcular(t, d.inicial[t] ?? d.inicialV2[t]); },
  losa: (t) => { const d = de('losa', 'ui/datos'); return d.calcular(t, d.inicial[t]); },
  pavimento: (t) => { const d = de('pavimento', 'ui/datos'); return d.calcular(t, d.inicial[t]); },
  vial: (t) => { const d = de('vial', 'ui/datos'); return t === 'cajon' ? d.formularioCajon({ ...d.inicialCajon, HWadm: '3.2' }) : t === 'cuneta' ? d.formularioCuneta(d.inicialCuneta) : d.formularioEstructura(d.inicialEstructura); },
};

// Valor del mapa «m» en (x, y), en las unidades del motor. null donde el cálculo no es válido.
function valorEn(app, tipo, m, caso, x, y) {
  let d = m.prepara ? m.prepara(caso.entrada, caso.resultado) : caso.entrada;
  if (m.circulo) d = { ...d, xc: caso.resultado.xc, yc: caso.resultado.yc, R: caso.resultado.R };
  d = { ...d, [m.x]: x, [m.y]: y };
  if (d.barrasX) delete d.barrasX;
  const s = motores[app]()[m.circulo ? 'circulo' : m.motor ?? tipo](d);
  if (!s.ok) return null;
  const v = m.valor(s.resultado, d);
  return Number.isFinite(v) ? v : null;
}
module.exports = { MAPAS, casos, motores, valorEn };

if (require.main === module) {
  const { mapaIsovalores } = require(path.join(raiz, 'frava-canal/src/draw/isovalores'));
  const { revisarMapa } = require('./revisar_mapa');
  const fallas = [];
  const apps = process.argv.slice(2);
  for (const app of apps.length ? apps : Object.keys(MAPAS)) {
    const nombre = 'mapas' + app[0].toUpperCase() + app.slice(1);
    const f = de(app, 'draw/' + nombre)[nombre];
    for (const [tipo, lista] of Object.entries(MAPAS[app])) {
      const caso = casos[app](tipo), t0 = process.hrtime.bigint(), mapas = f(tipo, caso), ms = Number(process.hrtime.bigint() - t0) / 1e6;
      const falla = (m) => fallas.push(`${app} ${tipo}: ${m}`);
      if (ms > 2500) falla(`los mapas tardan ${ms.toFixed(0)} ms`);
      if (f(tipo, { ok: false, errores: ['x'], resultado: null, entrada: caso.entrada }).length) falla('un caso no válido no debe dar mapas');
      for (const m of lista) {
        const mapa = mapas.find((q) => q.id === m.id);
        if (!mapa) { falla(`falta el mapa «${m.id}»`); continue; }
        revisarMapa(`${app} ${tipo} ${m.id}`, mapaIsovalores(mapa), (t) => fallas.push(t));
        const { xs, ys, valores } = mapa, plano = valores.flat().filter((v) => v != null);
        if (xs.length < 7 || ys.length < 7) falla(`${m.id}: la malla es de ${xs.length} × ${ys.length}; mínimo 7 × 7`);
        if (plano.length < valores.length * xs.length / 3) falla(`${m.id}: más de dos tercios del mapa están en blanco`);
        const lim = typeof m.limite === 'function' ? m.limite(caso.entrada, caso.resultado) : m.limite;
        if (lim != null && Number.isFinite(lim)) {
          const factorL = mapa.escala?.valor ?? 1;
          if (!mapa.limite || Math.abs(mapa.limite.valor * factorL - lim) > 1e-6 * Math.max(1, Math.abs(lim))) falla(`${m.id}: el límite debe ser ${lim}`);
        }
        if (m.campo) { centros(caso, mapa, falla); continue; }
        // «escala» lleva los ejes y el valor del mapa a las unidades del motor (p. ej. 0.001 si el eje va en mm y el motor usa m).
        const { x: ex = 1, y: ey = 1, valor: ev = 1 } = mapa.escala ?? {};
        let malos = 0;
        for (const j of [0, 1, ys.length >> 1, ys.length - 2, ys.length - 1]) for (const i of [0, 2, xs.length >> 1, xs.length - 1]) {
          const v = valorEn(app, tipo, m, caso, xs[i] * ex, ys[j] * ey), w = valores[j][i] == null ? null : valores[j][i] * ev;
          if ((v == null) !== (w == null) || v != null && Math.abs(v - w) > 1e-6 * Math.max(1e-6, Math.abs(v))) if (!malos++) falla(`${m.id}: en (${xs[i]}, ${ys[j]}) el mapa dice ${w} y el motor ${v}`);
        }
        const base = m.prepara ? m.prepara(caso.entrada, caso.resultado) : caso.entrada;
        if (base[m.x] != null && base[m.y] != null) {
          const dentro = (v, a) => v >= Math.min(...a) - 1e-9 && v <= Math.max(...a) + 1e-9;
          if (!mapa.punto || Math.abs(mapa.punto.x * ex - base[m.x]) > 1e-6 * Math.abs(base[m.x]) + 1e-12 || Math.abs(mapa.punto.y * ey - base[m.y]) > 1e-6 * Math.abs(base[m.y]) + 1e-12) falla(`${m.id}: el punto de diseño no es (${base[m.x]}, ${base[m.y]})`);
          else if (!dentro(mapa.punto.x, xs) || !dentro(mapa.punto.y, ys)) falla(`${m.id}: el punto de diseño queda fuera`);
        }
      }
    }
  }
  if (fallas.length) console.log(fallas.slice(0, 60).join('\n'));
  console.log(fallas.length + ' fallas');
  process.exitCode = fallas.length ? 1 : 0;
}

// Mapa de centros del talud: en cada centro, el menor FS entre los radios. Ningún círculo suelto puede dar menos.
function centros(caso, mapa, falla) {
  const { calcularCirculo } = de('muro', 'calc/talud'), { entrada: d, resultado: r } = caso;
  const minimo = Math.min(...mapa.valores.flat().filter((v) => v != null));
  if (minimo < r.FS - 0.02) falla(`centros: el mínimo del mapa ${minimo} es menor que el FS crítico ${r.FS}`);
  if (minimo > r.FS + 0.06) falla(`centros: el mínimo del mapa ${minimo} queda lejos del FS crítico ${r.FS}`);
  let malos = 0;
  mapa.ys.forEach((yc, j) => mapa.xs.forEach((xc, i) => {
    if ((i + j) % 5) return;
    let mejor = Infinity;
    for (let k = 1; k <= 24; k++) for (const D of [0, d.profundidadMax ?? 0]) {
      const s = calcularCirculo({ ...d, xc, yc, R: (yc + D) * (0.30 + 0.70 * k / 24) });
      if (s.ok) mejor = Math.min(mejor, s.resultado.FS);
    }
    const v = mapa.valores[j][i];
    if (Number.isFinite(mejor) ? v == null || Math.abs(v - mejor) > 0.05 * mejor : v != null) if (!malos++) falla(`centros: en (${xc}, ${yc}) el mapa dice ${v} y los círculos dan ${mejor}`);
  }));
}
