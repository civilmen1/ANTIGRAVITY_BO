const { cuentaGrupo, control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { documentoPavimento, dato } = require('./documentoPavimento');
const { carpetaMinima, nombres, citas } = require('../calc/mecanicista');
const { inicial } = require('../ui/datos');

const admisible = n => n === Infinity ? 'Ilimitado' : num(n);
const dano = n => num(n, 2, n > 1 ? 1 : undefined);
const criterios = r => Object.keys(citas).filter(k => r[k]);

function filasMecanicista(r) {
  return [
    ['Factor de seguridad F.S.', num(r.FS)], ['Tránsito ajustado N', num(r.N), 'ejes'],
    ['Peso del eje', num(r.eje), 'kN'],
    ...criterios(r).flatMap(k => [
      [(k === 'subrasante' ? 'εz' : 'εt') + ' de '+k + ' · '+r[k].punto + ' '+(r[k].direccion ?? ''), num(r[k].epsilon), 'με'],
      ['Nadm de '+k, admisible(r[k].Nadm), 'ejes'], ['Daño de '+k, dano(r[k].dano)],
    ]),
    ['σz máxima en la subrasante', num(r.subrasante.sz), 'kPa'],
    ['Deflexión central C', num(r.deflexion.centro), 'mm'], ['Deflexión máxima', num(r.deflexion.maxima), 'mm'],
    ['Nadm por deflexión', admisible(r.deflexion.Nadm), 'ejes'],
    ...Object.entries(r.granulares).flatMap(([k, v]) => [
      ['Nadm de '+k + ' granular', admisible(v.Nadm), 'ejes'], ['Daño informativo de '+k, dano(v.dano)]]),
  ];
}

function tablaInterfaces(r) {
  return [['Capa', 'Cara', 'z (cm)', 'σz (kPa)', 'εt (με)', 'εz (με)'], ...r.interfaces.map(f =>
    [f.nombre, f.cara, num(f.z * 100), num(f.sz) + ' '+f.puntoSz, num(f.et) + ' '+f.puntoEt, num(f.ez) + ' '+f.punto])];
}

function desarrollo(pasos, d, r) {
  const p = cuentaGrupo(pasos, 'Carga y tránsito', { ...d.carga, ...d, Zr: r.Zr }, 'DAP-06 p. 46');
  p('Peso del eje', 'P = 4·π·(a/100)²·q', r.eje, 'kN', 'DAP-06 pp. 48–49');
  p('Factor de seguridad', 'FS = 10^(−Zr·√(So²+Sw²))', r.FS);
  p('Tránsito ajustado', 'N = W18·FS', r.N, 'ejes');
  for (const [k, v] of [...criterios(r).map(k => [k, r[k]]), ...Object.entries(r.granulares)]) {
    const granular = r.granulares[k] === v;
    const ley = cuentaGrupo(pasos, k + (granular ? ' granular · informativo' : ''),
      { e: v.epsilon, E: d[k].E, C: d.C, N: r.N }, granular ? 'Asphalt Institute 1982 · DAP-06 p. 9' : citas[k]);
    if (v.epsilon <= 0) {
      ley('Sin demanda positiva', 'Daño = N·0', 0, '', 'DAP-06 p. 5');
      continue;
    }
    const formula = granular || k === 'subrasante' ? '1.365·10^(−9)·(1000000/e)^4.477'
      : k === 'carpeta' ? 'C·0.414·(1000000/e)^3.291·(1/(1000·E))^0.854'
      : d.base.E <= 10000 ? '10^(67.07−6.96·log₁₀(E)−18·log₁₀(e))' : '(150/e)^18';
    ley('Repeticiones admisibles en '+v.punto, 'Nadm = '+formula, v.Nadm, 'ejes');
    ley('Daño de '+k, 'Daño = N/Nadm', v.dano, '', 'DAP-06 p. 5');
  }
  cuentaGrupo(pasos, 'Deflexión informativa', { u: r.deflexion.maxima }, 'Asphalt Institute · DAP-06 p. 38')(
    'Repeticiones admisibles', 'Nad = (25.64/u)^4.196', r.deflexion.Nadm, 'ejes');
}

function memoriaMecanicistaHtml(d, resultado, meta) {
  const minima = resultado.minima ?? carpetaMinima(d);
  const r = { ...resultado, minima };
  const capas = nombres.filter(k => d[k]).map(k => {
    const c = d[k];
    const ejemplo = Object.keys(c).every(campo => c[campo] === inicial.mecanicista[k][campo]);
    return [k, c.tratamiento ?? '—', dato(c.h) ?? '∞', dato(c.E), dato(c.nu),
      ejemplo ? 'Por defecto · DAP-06 pp. 46–47' : 'Ingresado'];
  });
  const generales = [['W18', 'ejes'], ['R', '%'], ['So'], ['Sw'], ['C'], ['a', 'cm'], ['D', 'cm'], ['q', 'kPa']].map(([k, u]) => {
    const valor = d[k] ?? d.carga[k];
    const ejemplo = inicial.mecanicista;
    return [k, dato(valor), u, valor === (ejemplo[k] ?? ejemplo.carga[k]) ? 'Por defecto · DAP-06 pp. 46–49' : 'Ingresado'];
  });
  const entradaHtml = tablaVial(capas, ['Capa', 'Tratamiento', 'h (cm)', 'E (MPa)', 'ν', 'Origen'])+
    '<h3>Datos generales</h3>'+tablaVial(generales, ['Dato', 'Valor', 'Unidad', 'Origen']);
  const [cabecera, ...filas] = tablaInterfaces(r);
  const detalle = '<h3>Interfaces · máximos y puntos de control</h3>'+tablaVial(filas, cabecera)+
    '<p>εt positiva en tracción. σz y εz positivas en compresión. Sin tracción, la vida por fatiga es ilimitada.</p>';
  const comprobacion = minima.serie.filter(f => f.h === (minima.h ?? 40) || f.h === minima.h - 1);
  const barrido = '<h3>Comprobación de la carpeta mínima · DAP-06 p. 62</h3>' +
    tablaVial(comprobacion.map(f => [num(f.h), dano(f.carpeta), f.base == null ? '—' : dano(f.base), dano(f.subrasante)]),
      ['h (cm)', 'Daño de carpeta', 'Daño de base tratada', 'Daño de subrasante'], 'desempeno');
  const controles = criterios(r).map(k => control('Daño de '+k + ' · '+citas[k], r[k].dano, 1, '', r[k].dano <= 1));
  const minimo = ['Carpeta mínima', minima.h == null ? 'Sin solución de 5 a 40 cm' : num(minima.h), minima.h == null ? '' : 'cm'];
  return documentoPavimento('mecanicista', d, r, meta, [
    'LEA pp. 14–25. Integración de Huang para una huella circular uniforme, con continuidad de esfuerzos y desplazamientos.',
    'DAP-06 pp. 48–49. A es una rueda aislada, B suma los radios 0 y D, C suma dos veces D/2. Se toma la máxima tracción radial o tangencial.',
    'DAP-06 p. 46. Zr = Φ⁻¹(1 − R/100) = '+num(r.Zr) + '. En las leyes, e es la deformación en με, E el módulo en MPa y u la deflexión máxima en mm.',
    'Asphalt Institute 1982 · DAP-06 pp. 9, 29 y 34–35. Fatiga al fondo de la carpeta (20 % de fisuración) y huella de 13 mm sobre la subrasante.',
    r.base && 'Arellano y Thompson 1998 · DAP-06 p. 33. Fatiga al fondo de la base con cambio de ley por encima de 10000 MPa.',
    'DAP-06 p. 62. Barrido de 5 a 40 cm en pasos de 1 cm. El mínimo exige que también cumplan todos los espesores mayores del barrido.',
  ], [...filasMecanicista(r), minimo], (r.cumple ? 'Cumple' : 'No cumple') + ' el límite de daño de 1.00 por mecanismo (DAP-06 p. 5).', detalle + barrido,
  { entradaHtml, desarrollo, controles, subtitulo: 'Fatiga y ahuellamiento · DAP-06',
    metodo: 'Burmister · Capas elásticas homogéneas, isótropas, sin peso, infinitas en planta y adheridas sobre subrasante semiinfinita. Rueda doble.',
    resumen: [['Carpeta', num(d.carpeta.h), 'cm'], minimo, ['εt carpeta', num(r.carpeta.epsilon), 'με'], ['εz subrasante', num(r.subrasante.epsilon), 'με']] });
}
module.exports = { memoriaMecanicistaHtml, filasMecanicista, tablaInterfaces };
