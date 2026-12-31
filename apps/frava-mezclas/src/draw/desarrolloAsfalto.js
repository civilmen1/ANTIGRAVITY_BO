const { grupoPasos } = require('../../../frava-canal/src/draw/desarrolloHidraulico');
const { desarrolloHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { magnitudes } = require('../calc/asfaltoTablas');

function desarrolloAsfalto(d, r) {
  const pasos = [],
    v = { gb: d.gb, ...r.inicial, fino: r.granulometria[2.36] };
  const p = grupoPasos(pasos, 'Áridos y ligante', v, 'UN-05, diap. 24–33');
  const terminos = d.aridos.map(({ proporcion, gsb }, i) => {
    v['P' + (i + 1)] = proporcion;
    v['G' + (i + 1)] = gsb;
    return 'P' + (i + 1) + '/G' + (i + 1);
  });
  p('Gravedad específica combinada', 'gsb = 100/(' + terminos.join(' + ') + ')', r.gsb);
  v.pasa = r.granulometria[r.tamizRetenido];
  p('Primer retenido acumulado mayor al 10 % en ' + r.tamizRetenido + ' mm · TMN del tamiz superior ' +
    r.tmn + ' mm', 'retenido = 100 − pasa', 100 - v.pasa, '%');
  if (d.rice) {
    Object.assign(v, { pbRice: d.rice.pb, gmmRice: d.rice.gmm });
    p('Gravedad efectiva por Rice', 'gse = (100 − pbRice)/(100/gmmRice − pbRice/gb)', r.gse);
  } else v.gse = r.gse;
  p('Asfalto absorbido', 'pba = 100·(gse − gsb)·gb/(gsb·gse)', r.pba, '%');
  const inicio = grupoPasos(pasos, 'Estimación inicial', v, 'UN-06, diap. 5–6');
  inicio('Retenido a 2.36 mm', 'a = 100 − fino', v.a, '%');
  inicio('Fracción intermedia', 'b = fino − c', v.b, '%');
  if ((v.c > 5 && v.c < 6) || (v.c > 10 && v.c < 11)) {
    Object.assign(v, v.c < 6 ? { base: 5, ka: 0.2, kb: 0.18 } : { base: 10, ka: 0.18, kb: 0.15 });
    inicio('Coeficiente de finos', 'K = ka + (kb − ka)·(c − base)', v.K);
  }
  if (v.K != null) inicio('Asfalto inicial', 'P = 0.035·a + 0.045·b + K·c + F', r.inicial.pb, '%');
  for (const t of r.contenidos) {
    const datos = { ...v, pb: t.pb, n: t.muestras.length };
    const paso = grupoPasos(pasos, 'Pb ' + t.pb.toFixed(2) + ' %', datos, 'UN-05, diap. 24–33');
    paso('Gravedad máxima', 'gmm = 100/((100 − pb)/gse + pb/gb)', t.gmm);
    for (const [i, m] of t.muestras.entries()) {
      Object.assign(datos, { A: m.aire, S: m.sss, W: m.agua, E: m.estabilidad / m.factor, k: m.factor });
      paso('Volumen ' + (i + 1), 'V = S − W', m.volumen, 'cm³');
      paso('Gravedad aparente ' + (i + 1), 'G' + (i + 1) + ' = A/V', m.gmb);
      paso('Estabilidad corregida ' + (i + 1), 'R' + (i + 1) + ' = E·k', m.estabilidad, 'kN', 'UN-06, diap. 16');
      datos['F' + (i + 1)] = m.flujo;
    }
    for (const [k, letra] of [
      ['gmb', 'G'],
      ['estabilidad', 'R'],
      ['flujo', 'F'],
    ]) {
      const [nombre, u] = magnitudes[k];
      paso(nombre + ' promedio', k + ' = (' + t.muestras.map((_, i) => letra + (i + 1)).join(' + ') + ')/n', t[k], u);
    }
    paso('Vacíos de aire', 'va = 100·(gmm − gmb)/gmm', t.va, '%');
    paso('Vacíos minerales', 'vma = 100 − gmb·(100 − pb)/gsb', t.vma, '%');
    paso('Asfalto efectivo en volumen', 'vbe = vma − va', t.vbe, '%');
    paso('Vacíos llenos', 'vfa = 100·vbe/vma', t.vfa, '%');
    paso('Asfalto efectivo en masa', 'pbe = pb − pba·(100 − pb)/100', t.pbe, '%');
  }
  const q = r.diseno;
  if (q) {
    const leer = grupoPasos(pasos, 'Interpolación lineal', v, 'UN-06, diap. 21–22');
    const j = r.contenidos.findIndex((t, i, l) => i && (l[i - 1].va - 4) * (t.va - 4) <= 0);
    const l = r.contenidos[j - 1],
      h = r.contenidos[j];
    if (l && h.va !== l.va) {
      Object.assign(v, { pa: l.pb, pb: h.pb, vaA: l.va, vaB: h.va });
      leer('Contenido para Va de 4 %', 'objetivo = pa + (pb − pa)·(4 − vaA)/(vaB − vaA)', r.pb4, '%');
    }
    if (r.intervalo && q.pb !== r.pb4) {
      Object.assign(v, { izq: r.intervalo[0], der: r.intervalo[1], objetivo: r.pb4 });
      leer('Ajuste a la franja común', 'optimo = máx(izq; mín(der; objetivo))', q.pb, '%');
    }
    const i = Math.max(
      1,
      r.contenidos.findIndex(t => t.pb >= q.pb),
    );
    const a = r.contenidos[i - 1],
      b = r.contenidos[i];
    Object.assign(v, { pa: a.pb, pb: b.pb, optimo: q.pb });
    for (const k of ['gmb', 'gmm', 'va', 'vma', 'vfa', 'vbe', 'pbe', 'estabilidad', 'flujo']) {
      Object.assign(v, { ya: a[k], yb: b[k] });
      leer(magnitudes[k][0], k + ' = ya + (yb − ya)·(optimo − pa)/(pb − pa)', q[k], magnitudes[k][1]);
    }
    if (r.variable && q.va >= 3 && q.va <= 5) {
      v.ref = r.limites.vmaMin;
      leer(
        'Mínimo por TMN y Va',
        'umbral = ref + va − 4',
        r.controles.find(c => c.k === 'vma').min,
        '%',
        'UN-06, diap. 20',
      );
    }
    leer('Llenante/ligante', 'L = c/pbe', q.llenanteLigante);
    leer('Estabilidad/flujo', 'R = estabilidad/flujo', q.relacion, 'kN/mm');
    const masa = grupoPasos(pasos, 'Dosificación compactada', v, 'Balance de masas');
    masa('Densidad', 'rho = 1000·gmb', q.densidad, 'kg/m³');
    if (d.area) {
      Object.assign(v, { area: d.area, e: d.espesor, D: d.desperdicio ?? 0 });
      masa(
        'Volumen con desperdicio',
        'obra = area·e/100·(1 + D/100)',
        ((d.area * d.espesor) / 100) * (1 + v.D / 100),
        'm³',
      );
    }
    r.dosificacion.forEach((m, i) => {
      if (i) v.prop = d.aridos[i - 1].proporcion;
      masa(m.nombre, i ? 'M = (100 − optimo)·prop/10' : 'M = 10·optimo', m.tonelada, 'kg/t');
      masa(m.nombre, 'U = rho·M/1000', m.m3, 'kg/m³');
      if (d.area) masa(m.nombre, 'T = U·obra', m.total, 'kg');
    });
  }
  return desarrolloHtml(pasos, { ...d, briquetas: d.briquetas.map(({ pb, aire, agua, sss }) => [pb, aire, agua, sss]) });
}
module.exports = { desarrolloAsfalto };
