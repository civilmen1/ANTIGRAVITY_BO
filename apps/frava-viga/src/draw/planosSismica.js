const { enCm } = require('../../../frava-canal/src/draw/numero');
const { grupo, dimension } = require('../../../frava-agua/src/draw/planosAgua');
const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { proyectarArmado, extruir } = require('../../../frava-canal/src/draw/vista3d');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');

const acero = 'S-CONC-RBAR', hormigon = 'S-CONC', cota = 'C-ANNO-DIMS';

function vistaArmado(a, id, camara) {
  const { d, r, barras, aros, luz, posiciones } = a;
  const { b, h, c1 = 0, estribo } = d;
  const x = b / 2, z = h / 2;
  const borde = [[-x, -z], [x, -z], [x, z], [-x, z]];
  const sc = r.separacionConfinada, s = r.separacionCentral;
  if (id === '3d') {
    const v = grupo([68, -55], .01, 'VISTA ISOMÉTRICA', 86);
    v.ancho = 128;
    v.texto(0, 32, 'Sin escala');
    const metros = p => p.map(u => u / 1000);
    const caras = extruir(borde.map(metros), 0, luz / 1000, {});
    const lineas = barras.map(t => [t.inicio, t.fin].map(u => metros([u, t.y, t.z])));
    for (const u of posiciones) for (const aro of aros) lineas.push(aro.map(p => metros([u, ...p])));
    return proyectarArmado(v, caras, lineas, { alto: 68, cima: 28, ...camara });
  }
  if (id === 'seccion' || id === 'centro') {
    const centro = id === 'centro', zona = centro ? 'centro' : 'apoyo';
    const e = elegirEscala(Math.max(b / (a.torsion ? 84 : 40), h / 42));
    const v = grupo([a.torsion ? -65 : centro ? -31 : -99, -55], e / 1000, a.torsion ? 'SECCIÓN' : 'SECCIÓN · ' + zona.toUpperCase(), 86);
    v.ancho = a.torsion ? 130 : 66;
    v.texto(0, 32, 'Escala 1:' + e);
    const proyectar = p => p.map(u => u / e);
    v.linea([...borde, borde[0]].map(proyectar), hormigon);
    if (posiciones.length) for (const aro of aros) v.linea(aro.map(proyectar), acero);
    for (const t of barras) {
      if (!t.continua && (centro ? t.signo > 0 : t.signo < 0 || t.inicio > 0)) continue;
      v.linea([proyectar([t.y, t.z])], acero);
      v.trazos.at(-1).radio = t.db / 2000;
    }
    dimension(v, [-x / e, -z / e - 4], [x / e, -z / e - 4], String(b), false, -4);
    dimension(v, [-z / e, x / e + 4], [z / e, x / e + 4], String(h), true, 4);
    if (a.torsion) {
      v.texto(0, 25, 'Sup. ' + a.caras.superior.marca);
      v.texto(0, -34, 'Inf. ' + a.caras.inferior.marca);
      v.texto(0, -39, r.niveles ? r.niveles + ' Ø' + d.diametroTorsion + ' por lado' : 'Sin barras intermedias');
      return v;
    }
    const marca = c => c[zona] + ' Ø' + c.diametro;
    v.texto(0, 25, 'Sup. ' + marca(r.superior));
    v.texto(0, -34, 'Inf. ' + marca(r.inferior));
    v.texto(0, -39, posiciones.length ? 'Ø' + estribo + ' c/' + enCm(centro && r.estribosPorExtremo ? s : sc) + ' cm' : 'Sin paso viable');
    return v;
  }
  const planta = id === 'planta', alto = planta ? b : h;
  const e = elegirEscala(Math.max((luz + 2 * c1) / 252, alto / (a.torsion ? (planta ? 18 : 30) : (planta ? 16 : 22))));
  const v = grupo([0, planta ? 7 : 61], e / 1000, (planta ? 'PLANTA' : 'ALZADO') + ' · 1:' + e, planta ? 38 : 68);
  v.ancho = 266;
  const X = u => (u - luz / 2) / e, y = alto / (2 * e), izq = X(0), der = X(luz);
  v.linea([[izq, -y], [der, -y], [der, y], [izq, y], [izq, -y]], hormigon);
  const limite = y - d.recubrimiento / e;
  for (const u of posiciones) v.linea([[X(u), -limite], [X(u), limite]], acero);
  for (const t of barras) {
    const nivel = (planta ? t.y : t.z) / e;
    v.linea([[X(t.inicio), nivel], [X(t.fin), nivel]], acero);
    if (!planta && !t.continua) {
      // Despiece exterior para distinguir barras coincidentes en una capa.
      const f = t.signo * (y + 3);
      v.linea([[X(t.inicio), f], [X(t.fin), f]], acero);
    }
  }
  if (a.torsion) {
    if (planta) v.texto(0, -15, a.rotulo);
    else {
      // Llamadas de las caras en alzado, fuera del tramo acotado.
      for (const [cara, signo, nombre] of [['superior', 1, 'Sup.'], ['inferior', -1, 'Inf.']]) {
        const nivel = a.caras[cara].z / e;
        const inicio = Math.max(-90, izq);
        v.linea([[inicio, nivel], [-99, signo * 15], [-121, signo * 15]], cota);
        v.texto(-110, signo * 15 + 2, nombre + ' ' + a.caras[cara].marca);
      }
      dimension(v, [izq, -y - 6], [der, -y - 6], String(luz), false, -4);
      if (r.s) v.linea([[X(posiciones.at(-1)), 0], [88, 9], [123, 9]], cota);
      v.texto(105, 11, r.s ? d.ramas + ' ramas Ø' + estribo + ' c/' + enCm(r.s) + ' cm' : 'Sin estribos');
    }
  } else if (planta) {
    v.texto(0, -15, 'Luz libre ' + luz.toFixed(0) + ' mm · c1 = ' + c1 + ' mm en ambos extremos');
  } else {
    const fin = X(r.longitudConfinada);
    if (r.longitudConfinada <= luz) {
      for (const u of [izq, fin]) v.linea([[u, y + 4], [u, y + 10]], cota);
      dimension(v, [izq, y + 9], [fin, y + 9], '2h = ' + r.longitudConfinada, false, 3);
    }
    if (posiciones.length) {
      dimension(v, [izq, -y - 7], [X(50), -y - 7], '');
      v.texto(izq, -y - 12, '1.º a 5 cm');
    }
    v.texto(0, -29, !sc ? 'Sin paso viable' : r.estribosPorExtremo
      ? r.estribosPorExtremo + ' estribos por extremo c/' + enCm(sc) + ' cm · centro c/' + enCm(s) + ' cm máximo'
      : 'Confinamiento continuo c/' + enCm(sc) + ' cm máximo');
  }
  return v;
}

function laminaSismica(a) {
  const { d, r } = a;
  return {
    titulo: 'VIGA DE PÓRTICO SÍSMICO · ' + (r.des ? 'DES' : 'DMO'),
    subtitulo: 'Armado longitudinal y confinamiento', escala: 'S/E',
    grupos: ['perfil', 'planta', 'seccion', 'centro', '3d'].map(id => vistaArmado(a, id)),
    filas: [['Sección', d.b + ' × ' + d.h + ' mm'], ['Recubrimiento', d.recubrimiento + ' mm'],
      ['f′c / fy / fyt', [d.fc, d.fy, d.fyt].join(' / ') + ' MPa'], ['Luz libre', d.ln + ' m'],
      ['Mn negativo / positivo en apoyo', r.MnNegApoyo.toFixed(1) + ' / ' + r.MnPosApoyo.toFixed(1) + ' kN·m'],
      ['Mn negativo / positivo en centro', r.MnNegCentro.toFixed(1) + ' / ' + r.MnPosCentro.toFixed(1) + ' kN·m'],
      ['Ganchos superior / inferior', r.ldhNudo.superior.toFixed(1) + ' / ' + r.ldhNudo.inferior.toFixed(1) + ' mm'],
      ['Vgravedad', r.Vgravedad.toFixed(1) + ' kN'],
      ['Vsismo', r.Vsismo.toFixed(1) + ' kN'], ['Vdiseño', r.Vdiseno.toFixed(1) + ' kN'],
      ['Confinamiento 2h', r.longitudConfinada + ' mm'], ['Ramas por estribo', String(d.ramas)],
      ['Estribos totales', String(r.totalEstribos)], ['NSR-10 · Título C', estado(r.cumple)]],
    notas: ['Cotas en mm salvo indicación. Primer estribo a 5 cm de cada cara. Separaciones máximas.',
      'Barras adicionales desplazadas en alzado para lectura. Apoyo hasta ln/4 + d desde la cara.',
      'Criterio de dibujo: longitud de corte por confirmar con el diagrama de momentos.',
      'Estribos cerrados con ganchos sísmicos de más de 135° y extensión de 6db, no menor de 75 mm (C.2.2).',
      ...(d.ramas > 2 ? ['Cada rama interior abraza una barra. Alinee con ella las barras de la otra cara (C.7.10.5.3).'] : []),
      r.empalme ? `Empalmes a más de 2h de la cara. Sup. ${r.empalme.superior.toFixed(0)} · inf. ${r.empalme.inferior.toFixed(0)} mm, con estribos cerrados c/${enCm(r.empalme.separacion)} cm (C.21.5.2.3).`
        : 'Sin empalmes por traslapo dentro del nudo (C.21.3.4.5).',
      ...(d.nInfCentro > d.nInfApoyo ? ['Refuerzo inferior adicional en la mitad central de la luz, por confirmar.'] : []),
      'Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).'],
  };
}

module.exports = { vistaArmado, vistaSismica: vistaArmado, laminaSismica };
