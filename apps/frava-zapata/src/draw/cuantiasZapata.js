const { controlesCuantia } = require('../../../frava-canal/src/draw/cuantias');
const { avisosCuantia, revisarCuantias: revisar, pasosDeSecciones } = require('../../../frava-muro/src/draw/cuantiasArmado');
const { control } = require('../../../frava-canal/src/draw/controlDocumento');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');

// Las áreas y los cantos son los de cada capa del motor. En la losa AsMin
// ya corresponde a media altura, pero la cuantía se expresa sobre b·h.
function cuantiasZapata(datos, r) {
  const { fc = 21, fy = 420, diametro = 16, B, L, h } = datos;
  const lista = [];
  function parrilla(nombre, f, ancho, altura, d) {
    if (!f.barras && !f.AsProvisto) return;
    const As = f.AsProvisto ?? f.barras * areaBarra(diametro);
    const b = ancho * 1000;
    lista.push({ nombre, Mu: d && f.Mu, As, AsMin: f.AsMin, areaMin: b * altura * 1000, base: 'b·h',
      b, h: altura * 1000, cita: 'C.7.12.2.1', seccion: d && { b, d, fc, fy } });
  }
  function columna(nombre, p, cx, cy) {
    if (!p?.barras) return;
    const areaMin = cx * cy * 1e6;
    lista.push({ nombre, As: p.As, AsMin: .005 * areaMin, areaMin, base: 'cx·cy',
      cx: cx * 1000, cy: cy * 1000, cita: 'C.15.8.2.1' });
  }
  function aislada(d, z, prefijo = '') {
    parrilla(prefijo + 'flexión en X', z.flexionX, z.L ?? d.L, z.h ?? d.h, z.dx ?? z.dX);
    parrilla(prefijo + 'flexión en Y', z.flexionY, z.B ?? d.B, z.h ?? d.h, z.dy ?? z.dY);
    columna(prefijo + 'pasadores', z.unionMomento ?? z.pasadores, d.cx, d.cy);
  }

  if (r.viga) {
    const b = datos.bv * 1000;
    for (const cara of ['superior', 'inferior']) {
      const f = r.viga[cara];
      if (!f.barras) continue;
      const AsMin = Math.min(f.AsMin, 4 * f.AsReq / 3);
      lista.push({ nombre: 'viga ' + cara, As: f.AsProvisto, AsMin, areaMin: b * f.d, base: 'b·d',
        seccion: { b, d: f.d, fc, fy }, cita: AsMin < f.AsMin ? 'C.10.5.3' : 'C.10.5.1' });
    }
    const c = r.viga.cortante;
    if (c.Vu > c.phiVc / 2 && c.s) {
      const areaMin = b * c.s;
      lista.push({ nombre: 'estribos de viga', As: c.Av, areaMin, b, sCm: c.s / 10, fc, base: 'b·10·sCm',
        AsMin: areaMin * Math.max(.062 * Math.sqrt(fc), .35) / 420, cita: 'C.11.4.6.3' });
    }
    const z = r.zapata1;
    parrilla('exterior transversal', z.flexion, datos.B1, datos.h1, z.d);
    parrilla('exterior longitudinal', z.secundario, datos.L1, datos.h1);
    columna('exterior, pasadores', z.pasadores, datos.c1x, datos.c1y);
    aislada(r.entradaInterior, r.interior, 'interior, ');
  } else if (r.longitudinalInferior) {
    parrilla('longitudinal inferior', r.longitudinalInferior, B, h, r.dL);
    parrilla('longitudinal superior', r.longitudinalSuperior, B, h, r.dL);
    for (const n of [1, 2]) {
      const f = r['transversal' + n];
      parrilla('transversal ' + n, f, f.ancho, h, r.dT);
      columna('pasadores C' + n, r['pasadores' + n], datos['c' + n + 'x'], datos['c' + n + 'y']);
    }
  } else if (r.brazo != null) {
    if (r.secundario) {
      parrilla('transversal', r.flexion, L, h, r.d);
      parrilla('longitudinal', r.secundario, B, h);
    }
    if (r.pasadores) {
      const { As, AsMin } = r.pasadores;
      lista.push({ nombre: 'pasadores', As, AsMin, areaMin: datos.t * L * 1e6,
        base: 't·L', t: datos.t * 1000, L: L * 1000, cita: 'C.14.3.2' });
    }
  } else if (r.armado) {
    for (const [cara, ejes] of Object.entries(r.armado))
      for (const [eje, tipos] of Object.entries(ejes))
        for (const [tipo, f] of Object.entries(tipos))
          parrilla(cara + ' ' + eje + ', ' + tipo, f, 1, h, f.d);
    columna('pasadores', r.pasadores, datos.cx, datos.cy);
  } else if (r.flexionX) aislada(datos, r);
  return lista;
}

// C.15.4.2 y C.10.2.7, con el acero colocado y φ = 0.90 como el motor.
function momentoResistente({ As, seccion: { b, d, fc, fy } }) {
  return 0.9 * As * fy * (d - As * fy / (1.7 * fc * b)) / 1e6;
}

function filasCuantia(d, r) {
  return cuantiasZapata(d, r).flatMap(q => {
    const phiMn = q.Mu > 0 ? momentoResistente(q) : null;
    const resistencia = phiMn == null ? [] : [control(('Flexión, ' + q.nombre.replace('flexión ', '')).replace(', en ', ' en ') + ' · C.15.4',
      q.Mu, phiMn, 'kN·m', q.Mu <= phiMn + 1e-6)];
    return [...resistencia, ...controlesCuantia(q.nombre, q)];
  });
}

function revisarCuantias(caso) {
  return revisar(caso, filasCuantia);
}

function pasosCuantia(filas, entrada, r) {
  pasosDeSecciones(filas, cuantiasZapata(entrada, r), momentoResistente);
}

module.exports = { filasCuantia, avisosCuantia, revisarCuantias, pasosCuantia };
