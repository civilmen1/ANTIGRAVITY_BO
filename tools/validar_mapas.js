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
    juntas: [{ id: 'abertura', x: 'L', y: 'dT', valor: (r) => r.abertura, limite: 1 }],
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
  canal: {
    canal: [{ id: 'velocidad', x: 'S', y: 'Q', valor: (r) => r.V, limite: (d, r) => r.revestimiento.vMax }, { id: 'tirante', x: 'S', y: 'Q', valor: (r) => r.y }],
    remanso: [{ id: 'longitud', x: 'S0', y: 'Q', valor: (r) => Math.abs(r.L) }],
    infiltracion: [{ id: 'perdida', x: 'L', y: 'Q0', valor: (r) => 100 * (1 - r.eficiencia) }],
    tomas: [{ id: 'ancho', x: 'H', y: 'Q', valor: (r) => r.b }],
    'tomas-tirolesa': [{ id: 'captado', x: 'b', y: 'L', valor: (r) => r.Qcap, limite: (d) => d.Qdis }],
    'tomas-galeria': [{ id: 'captado', x: 'Lgaleria', y: 'H', valor: (r) => r.Q }],
    rapidas: [{ id: 'conjugado', x: 'b', y: 'Q', valor: (r) => r.y2 }],
    'rapidas-escalonada': [{ id: 'energia', x: 'b', y: 'Q', valor: (r) => r.Hres }],
    'rapidas-caida': [{ id: 'longitud', x: 'dz', y: 'Q', valor: (r) => r.Lt }],
    resalto: [{ id: 'energia', x: 'Q', y: 'y1', valor: (r) => r.dE }, { id: 'conjugado', x: 'Q', y: 'y1', valor: (r) => r.y2 }],
    caudales: [{ id: 'caudal', x: 'L', y: 'h', valor: (r) => r.Q }],
    transiciones: [{ id: 'tirante', x: 'bf', y: 'Q', valor: (r) => r.yf }],
    desarenador: [{ id: 'longitud', x: 'd', y: 'h', valor: (r) => r.L }],
    puenteCanal: [{ id: 'remanso', x: 'b', y: 'Q', valor: (r) => r.remanso, prepara: (d, r) => ({ ...d, b: r.b }) }],
    sifon: [{ id: 'perdidas', x: 'D', y: 'Q', valor: (r) => r.hT, limite: (d, r) => r.deltaZ, prepara: (d, r) => ({ ...d, D: r.D }) }],
    alcantarilla: [{ id: 'desnivel', x: 'anchoCamino', y: 'Q', valor: (r) => r.deltaZ }],
    tomaCanal: [{ id: 'carga', x: 'L', y: 'lateral.Q', valor: (r) => r.dh }],
  },
  agua: {
    captacion: [{ id: 'velocidad', x: 'Dc', y: 'Qdis', valor: (r) => r.v, limite: 0.6 }],
    poblacion: [{ id: 'poblacion', x: 't', y: 'i', valor: (r) => r.Pf }],
    aduccion: [{ id: 'presion', x: 'D', y: 'Q', valor: (r) => r.puntos.at(-1).pDin }, { id: 'velocidad', x: 'D', y: 'Q', valor: (r) => mayor(...r.tramos.map((t) => t.v)) }],
    tanque: [{ id: 'volumen', x: 'Qmaxd', y: 'C', valor: (r) => r.volumen }],
    rompePresion: [{ id: 'volumen', x: 'Q', y: 'tiempo', valor: (r) => r.volumen }],
    camarasPurga: [{ id: 'vaciado', x: 'D', y: 'L1', valor: (r) => r.vaciado.tiempo / 60, limite: 30,
      // El espesor de pared se conserva: De acompaña a D.
      junto: (d, base) => ({ ...d, De: d.D + base.De - base.D }) }],
    red: [{ id: 'presion', campo: true }],
    sanitario: [{ id: 'llenado', campo: true }],
    pluvial: [{ id: 'intensidad', campo: true }, { id: 'llenado', campo: true }],
    sumidero: [{ id: 'captacion', x: 'I', y: 'y', valor: (r) => 1000 * r.captacion }, { id: 'distancia', x: 'I', y: 'i', valor: (r) => r.distanciaCaptacion }],
  },
};

MAPAS.mezclas = {
  diseno: [{ id: 'cemento', x: 'fc', y: 'reduccionAgua', valor: (r, d) => r.dosificaciones[d.regla]?.cemento }, { id: 'arena', x: 'fc', y: 'moduloFinura', valor: (r, d) => r.dosificaciones[d.regla]?.arenaSeca }],
  asfalto: [{ id: 'va', campo: true }, { id: 'vma', campo: true }, { id: 'vfa', campo: true }],
};
const motores = {
  mezclas: () => ({ diseno: de('mezclas', 'calc/mezcla').calcularMezcla, asfalto: de('mezclas', 'calc/asfalto').calcularAsfalto }),
  muro: () => ({ ...Object.fromEntries(['Voladizo', 'Gravedad', 'Gavion', 'Talud', 'Armado'].map((n) => [n.toLowerCase(), de('muro', 'calc/' + n.toLowerCase())['calcular' + n]])), circulo: de('muro', 'calc/talud').calcularCirculo }),
  columna: () => ({ diagrama: de('columna', 'calc/diagrama').calcularDiagrama, verificar: de('columna', 'calc/verificar').verificarColumna, esbeltez: de('columna', 'calc/esbeltez').calcularEsbeltez,
    transversal: de('columna', 'calc/transversal').calcularTransversal, 'acero-armada': de('columna', 'calc/compresionAcero').calcularAcero, madera: de('columna', 'calc/madera').calcularMadera }),
  viga: () => Object.fromEntries(['flexion', 'cortante', 'flecha', 'flexionT', 'flechaT', 'alternativas'].map((n) => [n, de('viga', 'calc/' + n)['calcular' + n[0].toUpperCase() + n.slice(1)]])),
  losa: () => Object.fromEntries(['panel', 'directo', 'unaDireccion', 'nervada', 'vigueta'].map((n) => [n, de('losa', 'calc/' + n)['calcular' + n[0].toUpperCase() + n.slice(1)]])),
  pavimento: () => Object.fromEntries(['transito', 'flexible', 'rigido', 'pca', 'losa', 'juntas', 'pasadores', 'amarre', 'piso'].map((n) => [n, de('pavimento', 'calc/' + n)['calcular' + n[0].toUpperCase() + n.slice(1)]])),
  vial: () => ({ cajon: de('vial', 'calc/cajonHidraulica').calcularCajonHidraulica, cuneta: de('vial', 'calc/cuneta').calcularCuneta, estructura: de('vial', 'calc/cajonEstructura').calcularCajonEstructura }),
  canal: () => { const m = (f, n) => de('canal', 'calc/' + f)[n], t = m('tomas', 'calcularToma');
    return { canal: m('canal', 'calcularCanal'), remanso: (d) => { const r = m('remanso', 'metodoDirecto')(d); return { ok: true, ...r, ...r.resultado }; }, infiltracion: m('infiltracion', 'calcularInfiltracion'),
      tomas: t, 'tomas-tirolesa': t, 'tomas-galeria': t, rapidas: m('rapidas', 'calcularRapida'), 'rapidas-escalonada': m('rapidas', 'calcularEscalonada'), 'rapidas-caida': m('rapidas', 'calcularCaidaVertical'),
      resalto: (d) => m('resalto', 'calcularResalto')(d), caudales: m('aforos', 'calcularAforo'), transiciones: m('transiciones', 'calcularTransicion'), desarenador: m('desarenador', 'calcularDesarenador'),
      puenteCanal: m('puenteCanal', 'calcularPuenteCanal'), sifon: m('sifon', 'calcularSifon'), alcantarilla: m('alcantarilla', 'calcularAlcantarilla'), tomaCanal: m('tomaCanal', 'calcularTomaCanal') }; },
  agua: () => { const m = (f, n) => de('agua', 'calc/' + f)[n];
    return { captacion: m('captacion', 'calcularVertiente'), poblacion: m('poblacion', 'calcularPoblacion'), aduccion: m('aduccion', 'calcularAduccion'), tanque: m('tanque', 'calcularTanque'), rompePresion: m('rompePresion', 'calcularRompePresion'),
      camarasPurga: m('camarasPurga', 'calcularCamarasPurga'), red: m('red', 'calcularRed'), sanitario: m('sanitario', 'calcularSanitario'), pluvial: m('pluvial', 'calcularPluvial'), sumidero: m('sumideros', 'calcularSumidero') }; },
};
// En Canal y Agua el motor devuelve el resultado plano: resultado es el propio objeto y entrada, lo que se le pasó.
const ENTRADAS = {
  canal: {
    canal: { seccion: 'trapezoidal', Q: 1, S: 0.001, z: 1.5, revestimiento: 'concreto' },
    remanso: { seccion: 'trapezoidal', dims: { b: 2, z: 1.5 }, Q: 5, n: 0.015, S0: 0.001, y1: 2.5, y2: 1.3, tramos: 20 },
    infiltracion: { Q0: 2, b: 1, Z: 1.5, n: 0.025, S: 0.0008, L: 9, metodo: 'ingham' },
    tomas: { tipo: 'lateral', Q: 2.8, H: 1, Z: 0.1, M: 2.037, K: 0.85, Vr: 0.218, Vc: 1, anchoCanal: 1.3 },
    'tomas-tirolesa': { tipo: 'tirolesa', a: 0.02, t: 0.0254, alfa: 20, mu: 0.62, b: 5, L: 0.3, Qmax: 0.15, Brio: 5, Qdis: 0.2 },
    'tomas-galeria': { tipo: 'galeria', caso: 'dosCaras', K: 0.001, H: 4, h: 1, R: 50, Lgaleria: 20 },
    rapidas: { tipo: 'rapida', Q: 4.46, b: 2.5, n: 0.015, S0: 0.27, y0: 0.69, dx: 0.7164, longitud: 15.7608 },
    'rapidas-escalonada': { Q: 0.20583255, b: 0.6, h: 0.5, l: 0.6667 }, 'rapidas-caida': { Q: 1, b: 1, dz: 2 },
    resalto: { seccion: 'rectangular', dims: { b: 2 }, Q: 5, y1: 0.4 }, caudales: { tipo: 'francis', L: 1, N: 0, h: 0.2 },
    transiciones: { Q: 5, tipo: 'expansion', bf: 3, nf: 0.015, bc: 5, Zc: 1.5, S: 0.0005, n: 0.025, dh: 0.1 },
    desarenador: { Q: 1, d: 0.5, rhoS: 2.65, h: 1.5, C: 2, S: 0.02, llegada: { b: 1, z: 1, n: 0.025, S: 0.0005 } },
    puenteCanal: { Q: 0.8, b_canal: 1, Z: 1.5, S: 0.0005, n: 0.025, L_conducto: 25 },
    sifon: { Q: 1, b: 1, Z: 1, n: 0.025, S: 0.0005, Z6: 81.3, Z5: 80.8, Z2: 80.1, Z1: 80.6, L: 80 },
    alcantarilla: { Q: 0.5, b: 0.8, zCanal: 1, n: 0.025, S: 0.0005, cotaA: 105.5, H: 1, anchoCamino: 6 },
    tomaCanal: { principal: { Q: 1, b: 0.8, S: 0.001, z: 1, n: 0.025, fondo: 100 }, lateral: { Q: 0.2, b: 0.3, S: 0.001, z: 1, n: 0.025 }, L: 5 },
  },
  agua: {
    captacion: { Qdis: 1.5, QminFuente: 2, QmaxFuente: 3, Dc: 63.5 },
    poblacion: { zona: 'altiplano', Po: 5000, anioBase: 2026, t: 20, i: 2.5, Do: 100, d: 1, k1: 1.2, k2: 2, metodo: 'geometrico' },
    aduccion: { perfil: [[0, 100], [100, 96], [200, 97], [300, 94], [600, 90]], Q: 5, D: 0.1 },
    tanque: { Qmaxd: 13.885, C: 25, Dentrada: 0.1524, Dsalida: 0.1524 }, rompePresion: { Q: 2, tiempo: 5, Dentrada: 0.0508, Dsalida: 0.0508 },
    camarasPurga: { tipo: 'lodos', D: 0.1524, De: 0.16, recubrimiento: 1.12, presionEstatica: 35, L1: 500, dz1: 30, L2: 400, dz2: 24 },
    get red() { return require(path.join(raiz, 'frava-agua/tools/casos_agua')).casoRedTabla; }, get sanitario() { return require(path.join(raiz, 'frava-agua/tools/casos_agua')).casosColectorTabla.colector_largo; },
    get pluvial() { return require(path.join(raiz, 'frava-agua/tools/casos_agua')).casoPluvialTabla; }, get sumidero() { return de('agua', 'calc/sumideros').INICIAL_SUMIDERO; },
  },
};
const plano = (app) => (t) => { const entrada = ENTRADAS[app][t], r = motores[app]()[t](entrada); return { ok: r.ok, errores: r.errores, entrada, resultado: r }; };
const casos = {
  mezclas: (t) => {
    if (t === 'asfalto') { const { ejemploAsfalto, entradaAsfalto } = de('mezclas', 'ui/datosAsfalto'), entrada = entradaAsfalto(ejemploAsfalto); return { entrada, ...motores.mezclas().asfalto(entrada) }; }
    const entrada = de('mezclas', 'ui/datos').ejemplo; return { entrada, ...motores.mezclas().diseno(entrada) };
  },
  canal: plano('canal'), agua: plano('agua'),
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
  for (const [k, v] of [[m.x, x], [m.y, y]]) { const [a, b] = k.split('.'); d = { ...d, [a]: b ? { ...d[a], [b]: v } : v }; }
  if (m.junto) d = m.junto(d, caso.entrada);
  if (d.barrasX) delete d.barrasX;
  const s = motores[app]()[m.circulo ? 'circulo' : m.motor ?? tipo](d);
  if (!s.ok) return null;
  const v = m.valor(ENTRADAS[app] ? s : s.resultado, d);
  return Number.isFinite(v) ? v : null;
}
module.exports = { MAPAS, casos, motores, valorEn };

const CAMPOS = { 'mezclas-asfalto-va': marshall, 'mezclas-asfalto-vma': marshall, 'mezclas-asfalto-vfa': marshall, 'muro-talud-centros': centros, 'agua-red-presion': presiones, 'agua-sanitario-llenado': llenado, 'agua-pluvial-llenado': llenado, 'agua-pluvial-intensidad': intensidad };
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
        if (m.campo) { CAMPOS[`${app}-${tipo}-${m.id}`](caso, mapa, falla); continue; }
        // «escala» lleva los ejes y el valor del mapa a las unidades del motor (p. ej. 0.001 si el eje va en mm y el motor usa m).
        const { x: ex = 1, y: ey = 1, valor: ev = 1 } = mapa.escala ?? {};
        let malos = 0;
        for (const j of [0, 1, ys.length >> 1, ys.length - 2, ys.length - 1]) for (const i of [0, 2, xs.length >> 1, xs.length - 1]) {
          const v = valorEn(app, tipo, m, caso, xs[i] * ex, ys[j] * ey), w = valores[j][i] == null ? null : valores[j][i] * ev;
          if ((v == null) !== (w == null) || v != null && Math.abs(v - w) > 1e-6 * Math.max(1e-6, Math.abs(v))) if (!malos++) falla(`${m.id}: en (${xs[i]}, ${ys[j]}) el mapa dice ${w} y el motor ${v}`);
        }
        const cruda = m.prepara ? m.prepara(caso.entrada, caso.resultado) : caso.entrada;
        const base = Object.fromEntries([m.x, m.y].map((k) => [k, k.split('.').reduce((o, q) => o?.[q], cruda)]));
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

// Bilineal en la malla; null si alguna esquina no tiene valor.
function enMalla({ xs, ys, valores }, x, y) {
  const i = Math.min(xs.length - 2, Math.max(0, xs.findIndex((v) => v > x) - 1)), j = Math.min(ys.length - 2, Math.max(0, ys.findIndex((v) => v > y) - 1));
  const q = [valores[j][i], valores[j][i + 1], valores[j + 1][i], valores[j + 1][i + 1]];
  if (q.some((v) => v == null)) return null;
  const u = (x - xs[i]) / (xs[i + 1] - xs[i]), w = (y - ys[j]) / (ys[j + 1] - ys[j]);
  return q[0] * (1 - u) * (1 - w) + q[1] * u * (1 - w) + q[2] * (1 - u) * w + q[3] * u * w;
}
// Presiones de la red en planta: interpolación lineal por triángulos entre nudos, sin salir del rango de los nudos.
// mapa.origen = [x0, y0] que se resta a las coordenadas de los nudos.
function presiones({ resultado: r }, mapa, falla) {
  const p = r.nudos.map((n) => n.presion), v = mapa.valores.flat().filter((q) => q != null);
  if (Math.min(...v) < Math.min(...p) - 1e-6 || Math.max(...v) > Math.max(...p) + 1e-6) falla(`presion: el mapa va de ${Math.min(...v)} a ${Math.max(...v)} y los nudos de ${Math.min(...p)} a ${Math.max(...p)}`);
  const [x0, y0] = mapa.origen ?? [0, 0], margen = (Math.max(...p) - Math.min(...p)) * 0.12 + 1e-6;
  let vistos = 0;
  for (const n of r.nudos) {
    const q = enMalla(mapa, n.x - x0, n.y - y0);
    if (q == null) continue;
    vistos++;
    if (Math.abs(q - n.presion) > margen) falla(`presion: en ${n.id} el mapa da ${q} y la red ${n.presion}`);
  }
  if (!vistos && r.nudos.length > 4) falla('presion: ningún nudo cae dentro del mapa');
}
// Llenado y/D del tramo que rige (mapa.tramo = id) según pendiente S y caudal Q en L/s, con el diámetro adoptado.
function llenado({ resultado: r }, mapa, falla) {
  const { manning } = de('agua', 'calc/colector'), t = r.tramos.find((q) => q.id === mapa.tramo);
  if (!t) return falla('llenado: mapa.tramo debe ser el id del tramo que rige');
  const maximo = Math.max(...r.tramos.map((q) => q.yD));
  if (Math.abs(t.yD - maximo) > 1e-9) falla(`llenado: rige el tramo con y/D ${maximo}, no ${t.id}`);
  const { x: ex = 1, y: ey = 1 } = mapa.escala ?? {}, n = t.n ?? 0.013, uQ = (Q) => { try { return manning({ D: t.D, S: Q[0], n, Q: Q[1] }).yD; } catch { return null; } };
  const unidad = Math.abs((uQ([t.S, t.Q / 1000]) ?? 9) - t.yD) < 1e-3 ? 1 / 1000 : 1;
  let malos = 0;
  mapa.ys.forEach((Q, j) => mapa.xs.forEach((S, i) => {
    const v = uQ([S * ex, Q * ey * unidad]), w = mapa.valores[j][i];
    if ((v == null) !== (w == null) || v != null && Math.abs(v - w) > 1e-6) if (!malos++) falla(`llenado: en (S ${S}, Q ${Q}) el mapa dice ${w} y Manning ${v}`);
  }));
}
// Intensidad IDF: duración t en min (x) y período de retorno f en años (y), con la estación y el factor climático de la entrada.
function intensidad({ resultado: r }, mapa, falla) {
  const { intensidadIDF } = de('agua', 'calc/pluvial'), { estacion, ecuacion, factorClimatico } = r.entrada;
  let malos = 0;
  mapa.ys.forEach((f, j) => mapa.xs.forEach((t, i) => {
    const v = intensidadIDF({ estacion, ecuacion, f, t, factorClimatico }).i;
    if (!(Math.abs(v - mapa.valores[j][i]) < 1e-6 * v)) if (!malos++) falla(`intensidad: en (${t} min, ${f} años) el mapa dice ${mapa.valores[j][i]} y la IDF ${v}`);
  }));
}
// Vacíos en función de Pb (x) y Gmb (y), con Gsb, Gse y Gb del ensayo (UN-05, diap. 24-33).
function marshall({ entrada: d, resultado: r }, mapa, falla) {
  let malos = 0;
  mapa.ys.forEach((gmb, j) => mapa.xs.forEach((pb, i) => {
    const gmm = 100 / ((100 - pb) / r.gse + pb / d.gb), va = 100 * (gmm - gmb) / gmm, vma = 100 - gmb * (100 - pb) / r.gsb;
    const v = gmb > gmm ? null : { va, vma, vfa: 100 * (vma - va) / vma }[mapa.id], w = mapa.valores[j][i];
    if ((v == null) !== (w == null) || v != null && Math.abs(v - w) > 1e-6) if (!malos++) falla(`${mapa.id}: en (Pb ${pb}, Gmb ${gmb}) el mapa dice ${w} y la definición ${v}`);
  }));
  const { pb, gmb } = r.diseno;
  if (!mapa.punto || Math.abs(mapa.punto.x - pb) > 1e-9 || Math.abs(mapa.punto.y - gmb) > 1e-9) falla(`${mapa.id}: el punto de diseño debe ser (${pb}, ${gmb})`);
}
