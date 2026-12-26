const { desarrolloCanalHtml, grupoPasos } = require('../../../frava-canal/src/draw/desarrolloHidraulico');
const { G } = require('../../../frava-canal/src/calc/canal');
const { desarrolloHtml, esc, num } = require('./documentoAgua');
const { DIAMETROS_PVC, MATERIALES, perdidaDW, perdidaHW, viscosidad } = require('../calc/tuberias');
const { calcularAduccion } = require('../calc/aduccion');

function verificaciones(filas, evaluar) {
  const incumplen = new Set();
  const controles = filas.flatMap(fila => {
    const limites = evaluar(fila);
    if (limites.some(limite => limite[3] !== 'Cumple')) incumplen.add(fila);
    return limites;
  });
  return { controles, incumplen };
}

function seleccion(filas, criterios, nombre = f => f.id, incumplen) {
  if (filas.length <= 8) return { filas, nota: '' };
  const elegidos = new Set([filas[0]]);
  for (const criterio of criterios) {
    const candidatos = filas.filter(f => Number.isFinite(criterio(f)));
    if (candidatos.length) elegidos.add(candidatos.reduce((a, b) => criterio(a) <= criterio(b) ? a : b));
  }
  const lista = filas.filter(f => elegidos.has(f) || incumplen?.has(f));
  const extra = incumplen?.size ? ', incluidos todos los incumplimientos y avisos' : '';
  const resto = incumplen ? 'Para los demás se muestran los pasos de verificación.' : 'Los demás figuran en las tablas.';
  return { filas: lista, nota: '<p>Se desarrollan el primero y los casos críticos' + extra + ' (' +
    esc(lista.map(nombre).join(', ')) + '). ' + resto + '</p>' };
}

function desarrolloAduccion(r) {
  const pasos = [], e = r.entrada, material = MATERIALES[e.material];
  let nota = '';
  if (e.D == null && r.D) {
    // La selección automática no conserva los ensayos descartados. Pedir cada alternativa al motor.
    const motivos = DIAMETROS_PVC.filter(([, mm]) => mm / 1000 < r.D).map(([, mm]) => {
      const prueba = calcularAduccion({ ...e, D: mm / 1000 });
      const fallos = prueba.verificaciones?.slice(0, 5).filter(v => !v.ok).map(v => v.criterio);
      return mm + ' mm · incumple ' + (fallos?.length ? fallos : prueba.errores).join(', ');
    });
    nota = '<p>Primer diámetro admisible del catálogo PVC · ' + num(r.D * 1000, 2) + ' mm.</p>' +
      (motivos.length ? '<ul>' + motivos.map(m => '<li>' + esc(m) + '</li>').join('') + '</ul>' : '');
  }
  for (const [i, t] of r.tramos.entries()) {
    const v = { ...e, ...t, C: material.C, g: G, K: 210000000, k: material.k_mm / 1000, ν: viscosidad(e.temperatura) * 1e6 };
    const p = grupoPasos(pasos, 'Tubería ' + (i + 1), v);
    p('Longitud', 'L = hasta − desde', t.hasta - t.desde, 'm');
    p('Área', 'A = π·(1000·D)²/4', Math.PI * (1000 * t.D) ** 2 / 4, 'mm²');
    p('Velocidad', 'v = Q·1000/A', t.v, 'm/s');
    if (e.metodo === 'hw') p('Hazen–Williams', 'J = 1000·(Q/1000/(0.2785·C·D^2.63))^(1/0.54)', t.J * 1000, 'm/km');
    else {
      const { Re, f } = perdidaDW({ ...v, Q: e.Q / 1000, nu: v.ν / 1e6 });
      p('Reynolds', 'Re = v·D·10^6/ν', Re);
      if (Re < 2000) p('Fricción laminar', 'f = 64/Re', f);
      else {
        v.fi = f;
        p('Colebrook · comprobación de f', 'f = (−2·log₁₀(k/(3.7·D) + 2.51/(Re·√(fi))))^(−2)', f);
      }
      p('Darcy–Weisbach', 'J = 1000·f·v²/(2·g·D)', t.J * 1000, 'm/km');
    }
    p('Pérdida', 'hf = J·L/1000', t.hf, 'm');
    if (r.ariete[i]) {
      p('Celeridad', 'a = √(K·9.80665/1000/(1 + K·D·c/(E·e)))', r.ariete[i].celeridad, 'm/s');
      p('Tiempo crítico', 'Tr = 2·L/a', r.ariete[i].tiempoCritico, 's');
    }
  }
  if (r.ariete.length > 1) {
    const p = grupoPasos(pasos, 'Golpe de ariete', { ta: r.ariete[0].tiempoCritico, tb: r.ariete[1].tiempoCritico,
      L: r.tramos.at(-1).hasta - r.tramos[0].desde });
    p('Tiempo total', 'Tr = ta + tb', r.tiempoCritico, 's');
    p('Celeridad equivalente', 'ae = 2·L/Tr', r.celeridad, 'm/s');
  }
  const pendientes = e.perfil.slice(1).map(([x,z], i) => ({ x, z, xa: e.perfil[i][0], za: e.perfil[i][1] }));
  const s = f => 100 * Math.abs(f.z - f.za) / (f.x - f.xa);
  const menor = pendientes.reduce((a,b) => s(a) < s(b) ? a : b);
  grupoPasos(pasos, 'Perfil', menor)('Pendiente mínima', 'S = 100·|z − za|/(x − xa)', s(menor), '%');
  const fin = r.puntos.at(-1);
  const muestra = seleccion(r.puntos, [t => -t.pEst, t => !t.extremo ? t.pDin : NaN,
    t => !t.extremo ? t.pDin - t.D : NaN, t => !t.extremo ? t.piezo - t.terreno : NaN,
    t => t === fin ? t.piezo - e.llegada - e.residual : t !== r.puntos[0] && t.extremo && t.pEst > 0 ? t.pDin : NaN,
    t => -t.x], t => num(t.x, 2) + ' m');
  for (const t of muestra.filas) {
    const previo = r.puntos[r.puntos.indexOf(t) - 1];
    const tramo = r.tramos.find(a => t.x >= a.desde && t.x <= a.hasta && a.D === t.D);
    const v = { ...t, J: tramo.J * 1000, H: previo?.piezo ?? e.inicial, dx: t.x - (previo?.x ?? t.x), rec: e.recubrimiento };
    const lado = previo?.x === t.x ? ' · salida' : '';
    const p = grupoPasos(pasos, 'Perfil · ' + num(t.x, 3) + ' m' + lado, v);
    if (!previo || r.puntos.length > 8) p('Solera', 'Z = terreno − rec − D', t.tubo, 'm');
    else v.Z = t.tubo;
    if (!previo || previo.estatica !== t.estatica) v.Hp = t.estatica;
    else p('Piezométrica', 'Hp = H − J·dx/1000', t.piezo, 'm');
    // Las diferencias pequeñas pierden precisión al restar dos cotas de cuatro cifras.
    const referencia = Math.trunc(t.terreno / 100) * 100;
    if (Math.abs(t.terreno) >= 1000) {
      v.Hp -= referencia;
      v.estatica -= referencia;
      v.terreno -= referencia;
      v.Z -= referencia;
    }
    const origen = Math.abs(t.terreno) >= 1000 ? ' · cotas relativas a ' + referencia + ' m' : '';
    p('Dinámica' + origen, 'Pd = Hp − Z', t.pDin, 'm.c.a.');
    p('Estática' + origen, 'Pe = estatica − Z', t.pEst, 'm.c.a.');
    if (!t.extremo) {
      p('Sobre clave', 'Pc = Pd − D', t.pDin - t.D, 'm');
      p('Sobre terreno', 'Pt = Hp − terreno', t.piezo - t.terreno, 'm');
    }
    if (t === fin || previo && t.extremo && t.pEst > 0) p('Carga consumida', 'hf = estatica − Hp', t.estatica - t.piezo, 'm');
  }
  return desarrolloHtml(pasos, { maxDecimales: 5 }).replace('</h2>', '</h2>' + nota + muestra.nota);
}

// El resultado guarda los cierres en orden de las aristas ajenas al árbol de recorrido.
function caminosRed(r, raiz) {
  const caminos = new Map([[raiz.id, []]]), arbol = new Set();
  for (const [id, camino] of caminos) {
    for (const t of r.tramos) {
      if (t.a !== id && t.b !== id) continue;
      const otro = t.a === id ? t.b : t.a;
      if (caminos.has(otro)) continue;
      caminos.set(otro, [...camino, { t, signo: t.a === id ? 1 : -1 }]);
      arbol.add(t);
    }
  }
  return { caminos, enlaces: r.tramos.filter(t => !arbol.has(t)) };
}

function seleccionRed(r, fallosTramos, fallosNudos) {
  const tramos = seleccion(r.tramos, [t => t.v, t => -t.v], undefined, fallosTramos);
  const nudos = seleccion(r.nudos, [n => n.reservorio ? NaN : n.presion, n => -n.estatica], undefined, fallosNudos);
  return { tramos, nudos };
}

function desarrolloRed(r, fallosTramos, fallosNudos) {
  const pasos = [], raiz = r.nudos.find(n => n.reservorio);
  if (!raiz || !r.tramos.length) return '';
  const { caminos, enlaces } = caminosRed(r, raiz);
  // Los residuos se expresan al milésimo, sin conservar el signo de un cero redondeado.
  const residuo = valor => Number(valor.toFixed(3)) + 0;
  const { tramos, nudos } = seleccionRed(r, fallosTramos, fallosNudos);
  const detallados = new Set([...tramos.filas, ...nudos.filas]);
  for (const t of r.tramos) {
    const v = { ...t };
    const completo = detallados.has(t);
    const p = grupoPasos(pasos, 'Tramo ' + t.id + (completo ? ' · caudal final' : ' · verificación'), v);
    if (completo) {
      if (!enlaces.length) {
        const hijos = r.nudos.filter(n => caminos.get(n.id).some(a => a.t === t));
        hijos.forEach((n, i) => { v['q' + i] = n.demanda; });
        p('Demanda acumulada', 'Q = ' + (caminos.get(t.a).length > caminos.get(t.b).length ? '−' : '') +
          '(' + hijos.map((_, i) => 'q' + i).join(' + ') + ')', t.Q, 'L/s');
      }
      p('Resistencia para Q en L/s', 'R = L·(0.001/(0.2785·C·D^2.63))^(1/0.54)', perdidaHW({ ...t, Q: 0.001 }), 'm/(L/s)¹·⁸⁵²');
    }
    p('Velocidad', 'v = 4·|Q|/(1000·π·D²)', t.v, 'm/s');
    if (completo) p('Pérdida con signo', 'hf = R·Q·|Q|^(1/0.54 − 1)', t.hf, 'm');
  }
  enlaces.forEach((t,i) => {
    const a = caminos.get(t.a), b = caminos.get(t.b);
    let k = 0;
    while (a[k] && a[k] === b[k]) k++;
    const lazo = [{ t, signo: 1 }, ...a.slice(k), ...b.slice(k).map(x => ({ ...x, signo: -x.signo }))];
    const v = {};
    const h = lazo.map(({ t, signo }, j) => {
      v['h' + j] = t.hf;
      v['q' + j] = t.Q;
      return (signo > 0 ? '+ ' : '− ') + 'h' + j;
    }).join(' ').slice(2);
    const p = grupoPasos(pasos, 'Malla ' + (i + 1) + ' · ' + lazo.map(a => a.t.id).join(', '), v);
    p('Cierre', 'Σh = ' + h, residuo(r.cierres[i].h), 'm');
    const aportes = lazo.flatMap(({ t }, j) => t.Q ? ['h' + j + '/q' + j] : []);
    if (aportes.length) p('Suma de cocientes', 'Σ(h/Q) = ' + aportes.join(' + '),
      lazo.reduce((s, { t }) => s + (t.Q ? t.hf / t.Q : 0), 0), 'm/(L/s)');
  });
  for (const n of r.nudos) {
    const v = { z: n.cota, Hr: raiz.cota, demanda: n.reservorio ? -r.Qdemanda : n.demanda };
    if (!detallados.has(n) && n.reservorio) continue;
    const completo = detallados.has(n);
    const p = grupoPasos(pasos, 'Nudo ' + n.id + (completo ? '' : ' · verificación'), v);
    if (completo) {
      const flujos = r.tramos.filter(t => t.a === n.id || t.b === n.id);
      const suma = flujos.map((t,i) => {
        v['q' + i] = t.b === n.id ? t.Q : -t.Q;
        return 'q' + i;
      }).join(' + ');
      p('Balance neto', 'ΔQ = ' + suma + ' − demanda', residuo(flujos.reduce((s,t,i) => s + v['q' + i], 0) - v.demanda), 'L/s');
      const camino = caminos.get(n.id);
      if (camino.length) {
        const { t, signo } = camino.at(-1);
        v.Ha = r.nudos.find(m => m.id === (signo > 0 ? t.a : t.b)).piezo;
        v.hf = t.hf;
        p('Piezométrica', 'H = Ha ' + (signo > 0 ? '−' : '+') + ' hf', n.piezo, 'm');
      } else v.H = raiz.cota;
    } else v.H = n.piezo;
    p('Dinámica', 'Pd = H − z', n.presion, 'm.c.a.');
    p('Estática', 'Pe = Hr − z', n.estatica, 'm.c.a.');
  }
  return tramos.nota + nudos.nota + desarrolloCanalHtml(pasos);
}

module.exports = { verificaciones, seleccion, seleccionRed, desarrolloAduccion, desarrolloRed };
