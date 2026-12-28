const { G } = require('../../../frava-canal/src/calc/canal');
const { MATERIALES, DIAMETROS_PVC, perdidaHW, velocidad } = require('./tuberias');
const { CITAS, diametroDesague } = require('./aduccion');
const { positivo, DISENO_ESTRUCTURAL } = require('./tanque');

const citas = {
  hw: CITAS.hw, desague: CITAS.desague,
  empuje: 'Reglamento, 5.2.2 (14) b), p. 168',
  aire: 'Reglamento, 5.2.2 (6)–(7), p. 167', lodos: 'Reglamento, 5.2.3 (5), p. 169',
  alto: 'Reglamento, 5.2.2 (1), p. 167', bajo: 'Reglamento, 5.2.3 (1)–(2), pp. 168–169',
  tiempo: 'Reglamento, 5.2.2 (11), p. 168', corte: 'Reglamento, 5.2.2 (12), p. 168',
  descarga: 'Reglamento, 5.2.3 (7), p. 169', columna: 'Reglamento, 5.2.4, p. 169',
  ventilacion: 'Reglamento, 5.2.2 (9), p. 168', criterio: 'Criterio del proyectista',
  velocidad: 'Criterio del proyectista por analogía con NB 689, 6.4.6.1, p. 47',
};

function nivel(r, x) {
  const i = r.findIndex(([s]) => s >= x);
  if (i <= 0) return r[i < 0 ? r.length - 1 : 0][1];
  const [a, z] = r[i - 1], [b, w] = r[i];
  return z + (w - z) * (x - a) / (b - a);
}

function validos(rs, salida) {
  return Array.isArray(rs) && [1, 2].includes(rs.length) && rs.every(r =>
    Array.isArray(r) && r.length >= 2 && r.every((p, i) => Array.isArray(p) &&
      Number.isFinite(p[0]) && Number.isFinite(p[1]) && p[1] > salida &&
      (i ? p[0] > r[i - 1][0] : p[0] === 0 && p[1] === rs[0][0][1])));
}

function vaciarTramo({ ramales, D, d, C = 140, Cd = 0.6, longitudDescarga = 10, cotaSalida, pasos = 2000 }) {
  if (![D, d, C, Cd, pasos].every(positivo) || Cd > 1 || !Number.isInteger(pasos) ||
      !Number.isFinite(longitudDescarga) || longitudDescarga < 0 || !Number.isFinite(cotaSalida) ||
      !validos(ramales, cotaSalida)) throw new RangeError('Datos de vaciado inválidos.');
  const A = 1 / velocidad(1, D), K = 0.2785 * C * D ** 2.63;
  const L = ramales.map(r => r.at(-1)[0]), total = L.reduce((a, b) => a + b);
  const activos = new Set(), tabla = [];
  const perdida = Q => perdidaHW({ Q, D: d, C, L: longitudDescarga });
  const carga = Q => perdida(Q) + (velocidad(Q, d) / Cd) ** 2 / (2 * G);
  let tiempo = 0, qMinimo = Infinity, inicial, siguiente = 0;
  while (L.some(positivo)) {
    const z = ramales.map((r, i) => nivel(r, L[i]));
    // Bisecar la diferencia respecto del nivel mayor evita restar cargas
    // casi iguales cuando la salida es pequeña o el ramal está por agotarse.
    const cima = Math.max(...z), disponible = cima - cotaSalida;
    const aporte = (i, delta) => L[i] && delta > cima - z[i]
      ? K * ((delta - (cima - z[i])) / L[i]) ** 0.54 : 0;
    let a = 0, b = disponible;
    for (let j = 0; j < 44; j++) {
      const delta = (a + b) / 2;
      if (carga(aporte(0, delta) + aporte(1, delta)) > disponible - delta) b = delta;
      else a = delta;
    }
    const delta = (a + b) / 2, h = disponible - delta;
    const q = L.map((_, i) => aporte(i, delta)), Q = q.reduce((x, y) => x + y);
    if (!positivo(Q)) throw new RangeError('Sin carga disponible para vaciar.');
    if (!inicial) inicial = { h, q, Q, z, hf: perdida(Q), velocidades: q.map(x => x / A) };
    if (tiempo <= 60) q.forEach((x, i) => {
      if (x > 0) { activos.add(i); qMinimo = Math.min(qMinimo, x); }
    });
    if (1 - L.reduce((x, y) => x + y) / total >= siguiente) {
      tabla.push({ tiempo, z, Q });
      siguiente += 0.1;
    }
    const dt = A * Math.min(total / pasos / Math.max(...q), ...q.map((x, i) => x ? L[i] / x : Infinity));
    L.forEach((l, i) => {
      const resto = l - dt * q[i] / A;
      L[i] = resto < total * 1e-9 ? 0 : resto;
    });
    tiempo += dt;
  }
  tabla.push({ tiempo, z: ramales.map(r => r[0][1]), Q: 0 });
  return { tiempo, Qinicial: inicial.Q, inicial, qMinimo, vPrimerMinuto: qMinimo / A, sinDescarga: L.length - activos.size,
    volumen: total * A, A, total, tabla };
}

function geometriaCamara({ tipo, De, profundidadEje, eTapa = .2, eMuro = .2, eLosa = .2,
  B = tipo === 'aire' ? .9 : 1, ejePiso = tipo === 'aire' ? .2 : .55,
  alturaEquipo = 0, resalto = .05, ePobre = .1, vuelo = .1 }) {
  B = Math.max(B, De + .6);
  const holgura = tipo === 'aire' ? .10 : .15;
  ejePiso = Math.max(ejePiso, De / 2 + holgura);
  const exterior = B + 2 * eMuro;
  const base = profundidadEje + ejePiso + resalto - eTapa;
  const Hint = Math.max(base, ejePiso + alturaEquipo + .1);
  const hormigon = exterior ** 2 * (eLosa + eTapa) + (exterior ** 2 - B ** 2) * Hint - .36 * eTapa;
  return { tipo, B, Hint, ejePiso, holgura, exterior, hormigon, aumento: Hint - base,
    hormigonPobre: (exterior + 2 * vuelo) ** 2 * ePobre };
}

function estaciones(aduccion) {
  const nodos = aduccion.puntos.filter((p, i, ps) => !i || p.x > ps[i - 1].x);
  const aire = new Map(aduccion.valvulasAire.map(v => [v.x, v]));
  const lista = aduccion.purgas.map(({ x, cota }, i) => {
    const indice = nodos.findIndex(p => p.x === x);
    const p = nodos[indice], ramales = [], extremos = [];
    for (const sentido of [-1, 1]) {
      let j = indice;
      const r = [[0, cota]];
      while (nodos[j + sentido] && nodos[j + sentido].tubo >= nodos[j].tubo) {
        j += sentido;
        const n = nodos[j];
        r.push([Math.abs(n.x - x), n.tubo]);
        if (n.extremo || aduccion.valvulasAire.some(v => v.x === n.x)) break;
      }
      ramales.push(r);
      // El ramal conserva su longitud. Ambas caras de una meseta comparten ventosa.
      if (!nodos[j].extremo && !aire.has(nodos[j].x)) {
        let inicio = j, fin = j;
        while (nodos[inicio - 1]?.tubo === nodos[j].tubo) inicio--;
        while (nodos[fin + 1]?.tubo === nodos[j].tubo) fin++;
        const alto = nodos[inicio];
        if (nodos[inicio - 1]?.tubo < alto.tubo && nodos[fin + 1]?.tubo < alto.tubo) {
          j = inicio;
          if (!aire.has(alto.x)) aire.set(alto.x, { x: alto.x, cota: alto.tubo, agregada: true });
        }
      }
      extremos.push(nodos[j]);
    }
    return { tipo: 'lodos', etiqueta: 'VP-' + String(i + 1).padStart(2, '0'), x, cota,
      D: p.D, presionEstatica: p.pEst, presionTrabajo: p.pDin, ramales, extremos };
  });
  [...aire.values()].sort((a, b) => a.x - b.x).forEach(({ x, cota, agregada }, i) => {
    const p = nodos.find(n => n.x === x);
    lista.push({ tipo: 'aire', etiqueta: 'VA-' + String(i + 1).padStart(2, '0'), x, cota, agregada,
      D: p.D, presionEstatica: p.pEst, presionTrabajo: p.pDin, ramales: [], extremos: [] });
  });
  return lista.sort((a, b) => a.x - b.x);
}

function cortes(e) {
  let a = 0, b = 1;
  for (let i = 0; i < 16; i++) {
    const f = (a + b) / 2;
    const ramales = e.ramales.map(r => {
      const x = r.at(-1)[0] * f;
      return [...r.filter(([s]) => s < x), [x, nivel(r, x)]];
    });
    if (vaciarTramo({ ...e, ramales }).tiempo > 1800) b = f;
    else a = f;
  }
  return e.ramales.map(r => r.at(-1)[0] * a);
}

const catalogo = DIAMETROS_PVC.map(([, mm]) => mm / 1000);
const presentes = datos => Object.fromEntries(Object.entries(datos).filter(([, v]) => v != null));

function calcularCamarasPurga(datos = {}) {
  const { aduccion, ...manual } = datos;
  const lista = aduccion?.ok ? estaciones(aduccion) : [];
  const camara = lista[datos.camara] ? datos.camara : 0;
  const notas = [DISENO_ESTRUCTURAL, 'No se incluye la flotación con nivel freático.',
    'Cámara accesible con drenaje. NB 689, 6.5.2, p. 49. Reglamento, 5.2.2 (8) y 5.2.3 (6), pp. 168–169.',
    'Prever espacio para herramientas. Reglamento de redes, 4.4 (2), p. 301.',
    'Tapa sanitaria de 0.60 × 0.60 m. NB 689, 5.4.4 (analogía con vertientes).',
    'Ventilar por orificios en tapa o ventanas. Reglamento de válvulas, tuberías y accesorios, 2.4.5.3 (5), p. 329.'];
  const base = { obra: 'camarasPurga', ok: false, citas, notas, avisos: [], errores: [], verificaciones: [],
    entrada: { camara }, camaras: lista };
  if (aduccion && !aduccion.ok) {
    base.errores.push('Corrige la aducción antes de seleccionar una cámara.');
    return base;
  }
  if (aduccion && !lista.length) {
    base.avisos.push('La aducción calculada no tiene puntos altos ni bajos que requieran cámaras de purga.');
    return base;
  }

  function dimensionar(p, cambios) {
    const aire = p.tipo === 'aire';
    const sugerencias = { B: aire ? .9 : 1, ejePiso: aire ? .2 : .55, eMuro: .2, eTapa: .2, eLosa: .2,
      ePobre: .1, vuelo: .1, resalto: .05, drenaje: .1016, nivelAgua: 0, alturaEquipo: 0,
      Cd: .6, longitudDescarga: 10, bajada: .5, vMin: .6, material: 'pvc', recubrimiento: .6,
      ...presentes({ material: aduccion?.entrada.material, recubrimiento: aduccion?.entrada.recubrimiento,
        D: p.D, presionEstatica: p.presionEstatica, presionTrabajo: p.presionTrabajo }) };
    const e = { ...sugerencias, ...presentes(cambios), tipo: p.tipo, camara, cota: p.cota };
    const { D, tipo, material, presionEstatica } = e;
    e.De ??= D;
    e.presionTrabajo ??= presionEstatica;
    e.C = MATERIALES[material]?.C;
    e.profundidadEje = e.recubrimiento + e.De / 2;
    e.cotaSalida = p.cota - e.bajada;
    const deAduccion = aduccion ? ['D', 'material', 'recubrimiento', 'presionEstatica', 'presionTrabajo']
      .filter(k => cambios[k] == null) : [];
    const avisos = [], errores = [], verificaciones = [];
    if (p.agregada) avisos.push('La aducción puede omitir esta ventosa (5.2.2 (3), p. 167). Se propone para admitir aire al vaciar las purgas vecinas (5.2.2 (1), p. 167).');
    const r = { ...base, agregada: p.agregada, entrada: e, sugerencias, deAduccion, deInferido: cambios.De == null, avisos, errores, verificaciones,
      etiqueta: p.etiqueta, x: p.x, cota: p.cota, tipo };
    if (!['aire', 'lodos'].includes(tipo) || ![D, e.C, e.De, e.B, e.ejePiso, e.eMuro, e.eTapa, e.eLosa,
      e.ePobre, e.drenaje].every(positivo) || e.De < D ||
      ![e.recubrimiento, e.vuelo, e.resalto, e.nivelAgua, e.alturaEquipo, presionEstatica]
        .every(x => Number.isFinite(x) && x >= 0) || !Number.isFinite(e.presionTrabajo) ||
      [e.d, e.presionNominal, e.receptor].some(x => x != null && !positivo(x))) {
      errores.push('Revisa tipo, diámetros, material, presiones y dimensiones. El diámetro exterior debe ser al menos D.');
      return r;
    }
    if (!aire) {
      e.ramales = p.ramales ?? e.ramales ?? [[[0, 0], [e.L1, e.dz1]],
        ...(e.L2 != null || e.dz2 != null ? [[[0, 0], [e.L2, e.dz2]]] : [])];
      if (![e.Cd, e.longitudDescarga, e.bajada, e.vMin].every(positivo) || e.Cd > 1 ||
          !validos(e.ramales, e.cotaSalida) || e.ramales.some(r => r.some(([, z], i) => i && z < r[i - 1][1]))) {
        errores.push('Comprueba longitudes, desniveles no negativos, salida y coeficiente de descarga (0 < Cd ≤ 1).');
        return r;
      }
    }
    if (!aduccion && e.recubrimiento < .6)
      avisos.push('Recubrimiento menor de 0.60 m. Justificar el valor y proteger la tubería. ' + CITAS.recubrimiento + '.');
    const g = geometriaCamara(e);
    Object.assign(r, g, { ventilacion: e.nivelAgua + 1, terreno: p.cota + D / 2 + e.profundidadEje,
      piso: p.cota + D / 2 - g.ejePiso });
    if (g.aumento > 0) avisos.push('Se eleva la tapa para dejar 0.10 m libres sobre el equipo.');
    const verificar = (criterio, valor, limite, unidad, minimo, cita) => {
      const ok = minimo ? valor >= limite : valor <= limite;
      verificaciones.push({ criterio, valor, limite, unidad, minimo, cita, ok });
      if (!ok) avisos.push('No cumple · ' + criterio + '. ' + cita + '.');
    };
    const desague = diametroDesague(D);
    const minimo = aire ? Math.max(D / 4, D <= .1 ? .05 : .075) : desague.referencia;
    const inicial = !aire && desague.conserva ? D : catalogo.find(x => x >= minimo) ?? D;
    let d = e.d ?? inicial;
    const motivos = new Set();
    if (!aire) {
      for (;;) {
        const v = vaciarTramo({ ...e, d });
        r.vaciado = v;
        if (v.tiempo > 1800) motivos.add('tiempo · ' + citas.tiempo);
        if (v.vPrimerMinuto < e.vMin) motivos.add('velocidad · ' + citas.descarga);
        if (e.d != null || d >= D || (v.tiempo <= 1800 && v.vPrimerMinuto >= e.vMin)) break;
        d = catalogo.find(x => x > d && x <= D) ?? D;
      }
      const v = r.vaciado;
      if (e.d == null && d > inicial) avisos.push('Se supera D/3 (' + citas.lodos + ') por ' + [...motivos].join(' y ') + '.');
      verificar('Vaciado en 30 min', v.tiempo / 60, 30, 'min', false, citas.tiempo);
      verificar('Velocidad mínima del primer minuto', v.vPrimerMinuto, e.vMin, 'm/s', true, citas.velocidad);
      if (cambios === manual && v.tiempo > 1800 &&
          (d === D || vaciarTramo({ ...e, d: D }).tiempo > 1800)) {
        r.distanciasCorte = cortes({ ...e, d: D });
        r.desnivelCorte = r.distanciasCorte.map((x, i) => nivel(e.ramales[i], x) - p.cota);
        r.empujeCorte = r.desnivelCorte.map(dz => G * (presionEstatica - dz) * v.A);
        notas.push('Preferir tramos ascendentes para las válvulas de corte. ' + citas.corte + '. En un tramo descendente, revisar el paso lateral si la apertura puede dañar la válvula. Reglamento, 5.2.2 (14) a), p. 168.');
        if (r.empujeCorte.some(f => f > 20))
          avisos.push('Con empuje superior a 20 kN, la válvula de compuerta necesita paso lateral con su propia válvula de cierre. ' + citas.empuje + '.');
        avisos.push('Válvulas de corte a un máximo de ' + r.distanciasCorte.map(x => x.toFixed(2)).join(' y ') + ' m. ' + citas.corte + '.');
      }
      if (v.sinDescarga) avisos.push('Ramales sin descarga en el primer minuto: ' + v.sinDescarga + '.');
      if (e.receptor != null) verificar('Caudal inicial admisible por el receptor', v.Qinicial * 1000, e.receptor, 'L/s', false, citas.descarga);
      if (e.ramales.some(r => r.some(([x, z], i) => i && Math.atan2(z - r[i - 1][1], x - r[i - 1][0]) > 25 * Math.PI / 180)))
        avisos.push('Ramal de más de 25°. Usar válvula de limpieza y purga de lodos. ' + citas.bajo + '.');
      if (p.extremos?.some(n => !n.extremo && !lista.some(a => a.tipo === 'aire' && a.x === n.x)))
        avisos.push('Punto alto sin ventosa ni extremo abierto. Falta entrada de aire al vaciar. ' + citas.alto + '.');
    } else if (e.presionTrabajo < 4) avisos.push('Presión de trabajo menor de 4 m.c.a. Usar columna de ventilación. ' + citas.columna + '.');
    if (e.presionNominal != null) verificar('Presión estática ≤ nominal de la válvula', presionEstatica, e.presionNominal, 'm.c.a.', false, citas.criterio);
    // Para la selección se usa el extremo superior del intervalo del artículo.
    // Un diámetro manual dentro del intervalo también es admisible.
    const inferior = aire ? Math.max(D / 6, D <= .1 ? .05 : .075) : desague.inferior;
    verificar('Diámetro mínimo de válvula', d * 1000, inferior * 1000, 'mm', true, citas[tipo]);
    if (!aire && desague.conserva) verificar('Desagüe igual al diámetro de aducción', d * 1000, D * 1000, 'mm', false, citas.lodos);
    else if (!aire && d > D) avisos.push('La descarga supera el diámetro de la aducción. ' + citas.lodos + '.');
    if (e.d != null && d > inicial) avisos.push('El diámetro indicado supera el comercial de referencia. ' + citas[tipo] + '.');
    sugerencias.d = inicial;
    return { ...r, ok: true, d, minimo, diametroVentilacion: Math.max(.075, d) };
  }

  const seleccion = lista[camara] ?? { tipo: datos.tipo, cota: datos.ramales?.[0]?.[0]?.[1] ?? 0,
    etiqueta: datos.tipo === 'aire' ? 'VA-01' : 'VP-01' };
  const r = dimensionar(seleccion, manual);
  if (!r.ok) return r;
  r.camaras = lista.map((p, i) => {
    const c = i === camara ? r : dimensionar(p, {});
    return { ...p, avisos: c.avisos, B: c.B, Hint: c.Hint, d: c.d, tiempo: c.vaciado?.tiempo,
      Qinicial: c.vaciado?.Qinicial, volumen: c.vaciado?.volumen };
  });
  if (r.tipo === 'aire') {
    notas.push('Confirma con el catálogo que la válvula de cierre y la ventosa caben en la altura interior.',
      'Ventosa de doble efecto para expulsar y admitir aire. Reglamento, 5.2.2 (13), p. 168.',
      'Interponer válvula de cierre. Reglamento de válvulas, tuberías y accesorios, 2.4.5.3 (3), p. 329.');
    const vecinas = r.camaras.filter(c => c.extremos.some(n => n.x === r.x));
    if (vecinas.length) {
      r.vecinas = vecinas;
      r.Qentrada = Math.max(...vecinas.map(c => c.Qinicial));
      r.volumenVecino = vecinas.reduce((s, c) => s + c.volumen, 0);
      r.Qsalida = r.volumenVecino / 3600;
    } else notas.push('Sin purgas vecinas calculadas. Determinar los caudales antes de elegir la ventosa en catálogo.');
  } else notas.push('Desagüe en punto bajo. ' + citas.bajo + '. Salir con D y reducir excéntricamente a ras de solera hasta un punto alejado del trazado. NB 689, 6.5.2, p. 49. Reglamento, 5.2.3 (4), p. 169.');
  return r;
}

module.exports = { calcularCamarasPurga, vaciarTramo, geometriaCamara };
