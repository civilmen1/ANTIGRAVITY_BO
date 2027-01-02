const { desarrolloCanalHtml, grupoPasos } = require('../../../frava-canal/src/draw/desarrolloHidraulico');
const { G } = require('../../../frava-canal/src/calc/canal');
const { tabla, metodoHtml, control, deDetalle, nombreDato } = require('./documentoAgua');
const { formatoBO: f, progresiva } = require('./perfilAduccion');
const { memoriaObraAgua } = require('./memoriaTanque');

const campos = {
  D: ['Diámetro de aducción', 'm'], De: ['Diámetro exterior', 'm'], recubrimiento: ['Recubrimiento', 'm'],
  presionEstatica: ['Presión estática', 'm.c.a.'], presionTrabajo: ['Presión de trabajo', 'm.c.a.'],
  presionNominal: ['Presión nominal de válvula', 'm.c.a.'], d: ['Diámetro de válvula', 'm'],
  L1: ['Longitud del ramal 1', 'm'], dz1: ['Desnivel del ramal 1', 'm'],
  L2: ['Longitud del ramal 2', 'm'], dz2: ['Desnivel del ramal 2', 'm'],
  receptor: ['Caudal admisible del receptor', 'L/s'], vMin: ['Velocidad de arrastre', 'm/s'],
  longitudDescarga: ['Longitud de descarga', 'm'], bajada: ['Salida bajo solera', 'm'], Cd: ['Coeficiente de descarga', ''],
  B: ['Ancho interior mínimo', 'm'], ejePiso: ['Altura mínima del eje', 'm'], alturaEquipo: ['Altura del equipo desde el eje', 'm'],
  eTapa: ['Espesor de tapa', 'm'], eMuro: ['Espesor de muro', 'm'], eLosa: ['Espesor de losa', 'm'],
  ePobre: ['Espesor de hormigón pobre', 'm'], vuelo: ['Vuelo de la base', 'm'], resalto: ['Tapa sobre terreno', 'm'],
  drenaje: ['Diámetro de drenaje', 'm'], nivelAgua: ['Agua sobre terreno', 'm'],
};
const descarga = ['Cd', 'longitudDescarga', 'bajada', 'vMin', 'receptor'];

function desarrolloPurga(r) {
  const pasos = [], e = r.entrada, c = r.citas, v = r.vaciado;
  const x = { ...e, d: r.d, g: G, holgura: r.holgura, ancho: e.B, altura: e.ejePiso };
  const p = grupoPasos(pasos, 'Geometría de la cámara', x, c.criterio);
  p('Profundidad del eje', 'P = recubrimiento + De/2', e.profundidadEje, 'm');
  p('Ancho libre', 'B = máx(ancho; De + 0.60)', r.B, 'm');
  p('Eje sobre piso', 'E = máx(altura; De/2 + holgura)', r.ejePiso, 'm');
  p('Altura interior', 'H = E + máx(P + resalto − eTapa; alturaEquipo + 0.10)', r.Hint, 'm');
  p('Lado exterior', 'X = B + 2·eMuro', r.exterior, 'm');
  p('Muros', 'Vm = (X² − B²)·H', (r.exterior ** 2 - r.B ** 2) * r.Hint, 'm³');
  p('Losa y tapa', 'Vl = X²·eLosa + (X² − 0.60²)·eTapa', r.hormigon - x.Vm, 'm³');
  p('Hormigón', 'Vh = Vm + Vl', r.hormigon, 'm³');
  p('Hormigón pobre', 'Vp = (X + 2·vuelo)²·ePobre', r.hormigonPobre, 'm³');
  p('Abertura sobre terreno', 'Hv = nivelAgua + 1', r.ventilacion, 'm', c.ventilacion);
  if (r.tipo === 'aire') {
    p('Referencia de ventosa', e.D <= .1 ? 'dr = máx(D/4; 0.05)' : 'dr = máx(D/4; 0.075)', r.minimo, 'm', c.aire);
  } else if (r.minimo !== e.D) {
    p('Referencia de purga', 'dr = máx(D/3; 0.075)', r.minimo, 'm', c.lodos);
  }
  p('Diámetro adoptado', 'dn = 1000·d', 1000 * r.d, 'mm', c[r.tipo]);
  if (v) {
    const { inicial: i } = v;
    const q = grupoPasos(pasos, 'Equilibrio inicial y vaciado', x, c.descarga);
    Object.assign(x, { L: v.total, h: i.h, t: v.tiempo, qmin: v.qMinimo });
    q('Cota de la boca', 'zs = cota − bajada', e.cotaSalida, 'm', c.criterio);
    q('Área de aducción', 'A = π·D²/4', v.A, 'm²');
    q('Área de salida', 'Ad = π·d²/4', Math.PI * r.d ** 2 / 4, 'm²');
    q('Volumen inicial', 'V = A·L', v.volumen, 'm³');
    e.ramales.forEach((ramal, j) => {
      const [l, z] = ramal.at(-1);
      Object.assign(x, { l, z });
      q('Carga disponible ' + (j + 1), 'carga = z − zs', z - e.cotaSalida, 'm');
      q('Aporte ' + (j + 1), 'Q' + j + ' = 0.2785·C·D^2.63·(máx(0; carga − h)/l)^0.54', i.q[j], 'm³/s');
      q('Velocidad ' + (j + 1), 'v' + j + ' = Q' + j + '/A', i.velocidades[j], 'm/s');
    });
    q('Caudal inicial', i.q.length === 2 ? 'Q = (Q0 + Q1)·1000' : 'Q = Q0·1000', i.Q * 1000, 'L/s');
    q('Pérdida en descarga', 'hf = longitudDescarga·(Q/1000/(0.2785·C·d^2.63))^(1/0.54)', i.hf, 'm');
    q('Carga comprobada', 'hc = hf + (Q/1000/Ad/Cd)²/(2·g)', i.h, 'm');
    q('Mínimo activo en 60 s', 'vmin = qmin/A', v.vPrimerMinuto, 'm/s', c.velocidad);
    q('Tiempo integrado en minutos', 'T = t/60', v.tiempo / 60, 'min', c.tiempo);
    r.empujeCorte?.forEach((empuje, j) => {
      x.dz = r.desnivelCorte[j];
      q('Empuje de corte del ramal ' + (j + 1), 'F = 9.81·(presionEstatica − dz)·π·D²/4', empuje, 'kN', c.empuje);
    });
  } else if (r.vecinas) {
    const [a, b] = r.vecinas;
    Object.assign(x, { Va: a.volumen, Vb: b?.volumen ?? 0, Qa1: a.Qinicial, Qa2: b?.Qinicial ?? 0 });
    p('Volumen vecino', 'V = Va + Vb', r.volumenVecino, 'm³', c.tiempo);
    p('Mayor descarga vecina', 'pico = máx(Qa1; Qa2)', r.Qentrada, 'm³/s', c.alto);
    p('Admisión de aire', 'Qa = pico·1000', r.Qentrada * 1000, 'L/s', c.alto);
    p('Expulsión al llenar', 'Qs = 1000·V/3600', r.Qsalida * 1000, 'L/s', c.tiempo);
  }
  return desarrolloCanalHtml(pasos);
}

function memoriaCamarasPurgaHtml(r, meta = {}) {
  const e = r.entrada, c = r.citas, v = r.vaciado;
  const fuente = k => r.deAduccion.includes(k) ? 'Aducción calculada' : k === 'vMin' ? c.velocidad : c.criterio;
  const resumen = [['Válvula', f(r.d * 1000), 'mm'], ['Ancho libre', f(r.B), 'm'], ['Altura interior', f(r.Hint), 'm']];
  const datos = [['Cámara', r.etiqueta + ' · Purga de ' + r.tipo, '', r.camaras.length ? 'Aducción calculada' : 'Ingresado'],
    ['Material', nombreDato(e.material), '', fuente('material')], ['Hazen–Williams', e.C, '', c.hw]];
  for (const [k, [nombre, u]] of Object.entries(campos)) {
    if (k === 'd' || e[k] == null || /^(L|dz)\d/.test(k) || (!v && descarga.includes(k))) continue;
    if (k === 'alturaEquipo' && !e[k]) datos.push([nombre, 'Por confirmar con el catálogo', '', '']);
    else datos.push([nombre, f(e[k], 4), u, k === 'De' && r.deInferido ? 'Igual al diámetro interior' : fuente(k)]);
  }
  datos.push(['Válvula', f(r.d * 1000), 'mm', (e.d ? 'Ingresado' : v && r.minimo === e.D ? 'Igual a la aducción' : 'Selección comercial') + ' · ' + c[r.tipo]]);
  const perfil = v ? tabla(['Ramal', 'Distancia (m)', 'Solera (m)', 'Fuente'], e.ramales.flatMap((a, i) =>
    a.map(([s, z]) => [i + 1, f(s), f(z), r.camaras.length ? 'Aducción calculada' : 'Ingresado']))) : '';
  const metodo = ['B y altura libres para trabajar con herramientas. Tapa de 0.60 × 0.60 m y drenaje. ' + c.criterio + '.',
    (e.d ? 'Se verifica el diámetro ingresado sin modificarlo.' : v && r.minimo === e.D ? 'Se adopta el diámetro de la aducción.' : 'Se redondea al siguiente diámetro comercial disponible a partir del extremo superior del intervalo.') + ' ' + c[r.tipo] + '.',
    'Holgura bajo el tubo de ' + f(r.holgura) + ' m. ' + c.criterio + '.',
    ...(v ? ['Para D > 100 mm, desagüe de D/4 a D/3, mínimo 75 mm. ' + c.lodos + '.', c.desague,
      'Vaciado cuasi permanente con aire atmosférico. En cada paso se resuelve por bisección ΣQi = Q con Hazen–Williams. ' + c.hw + '.',
      'h = Q²/(2g·Cd²·Ad²) + Ld·[Q/(0.2785·C·d^2.63)]^(1/0.54). Se usa Q en m³/s y g = 9.81 m/s².',
      'Qi = 0.2785·C·D^2.63·[máx(0, zi − zsalida − h)/Li]^0.54. La carga h incluye la pérdida en la descarga y la salida por orificio.',
      'Se integra ΔLi = −Qi·Δt/A hasta vaciar ambos ramales. Se registra el menor caudal positivo del primer minuto. ' + c.descarga + '.']
      : ['Ventosa en punto alto de D/4 a D/6, mínimo 50 mm hasta DN 100 y 75 mm para diámetros mayores. ' + c.alto + '.',
        'Admisión según el mayor caudal inicial vecino. Expulsión según el volumen vecino en 60 min. ' + c.tiempo + '.'])];
  const resultados = [...resumen, ['Hormigón', f(r.hormigon, 3), 'm³'], ['Hormigón pobre', f(r.hormigonPobre, 3), 'm³'],
    ['Ventilación', f(r.ventilacion), 'm']];
  let detalle = '';
  if (v) {
    resultados.push(['Volumen', f(v.volumen, 3), 'm³'], ['Tiempo de descarga', f(v.tiempo / 60), 'min'],
      ['Ramales sin aporte en 60 s', v.sinDescarga, ''], ['Velocidad mínima', f(v.vPrimerMinuto, 3), 'm/s']);
    resultados.push(['Carga inicial', f(v.inicial.h, 3), 'm'], ['Caudal inicial', f(v.Qinicial*1000, 3), 'L/s']);
    r.distanciasCorte?.forEach((distancia, i) => resultados.push(
      ['Corte del ramal ' + (i + 1), f(distancia), 'm'],
      ['Desnivel sobre el punto bajo del ramal ' + (i + 1), f(r.desnivelCorte[i]), 'm'],
      ['Empuje de corte del ramal ' + (i + 1), f(r.empujeCorte[i]), 'kN']));
    detalle = '<h3>Integración del vaciado</h3>' + tabla(['Tiempo (s)', ...e.ramales.map((_, i) => 'Nivel ' + (i + 1) + ' (m)'), 'Caudal (L/s)'],
      v.tabla.map(a => [f(a.tiempo), ...a.z.map(z => f(z)), f(a.Q * 1000, 3)]));
  } else if (r.vecinas) {
    resultados.push(['Entrada de aire', f(r.Qentrada * 1000, 3), 'L/s'], ['Salida de aire', f(r.Qsalida * 1000, 3), 'L/s']);
    detalle = tabla(['Purga vecina', 'Volumen (m³)', 'Caudal inicial (L/s)'], r.vecinas.map(a => [a.etiqueta, f(a.volumen, 3), f(a.Qinicial * 1000, 3)]));
  }
  if (r.camaras.length) detalle += '<h3>Cámaras de la aducción</h3>' + tabla(['Etiqueta', 'Origen', 'Progresiva', 'Solera (m)', 'Válvula (mm)', 'B × B × H (m)', 'Tiempo (min)'],
    r.camaras.map(a => [a.etiqueta, a.agregada ? 'Entrada de aire al vaciar' : 'Aducción', progresiva(a.x), f(a.cota), f(a.d * 1000), [a.B, a.B, a.Hint].map(n => f(n)).join(' × '), f(a.tiempo / 60)]));
  return memoriaObraAgua(r, meta, { resumen,
    inicio: '<h2>Datos de entrada</h2>' + tabla(['Dato', 'Valor', 'Unidad', 'Fuente'], datos) + perfil +
      '<h2>Método y ecuaciones</h2>' + metodoHtml(metodo),
    resultados: '<h2>Resultados</h2>' + tabla(['Resultado', 'Valor', 'Unidad'], resultados) + detalle,
    controles: r.verificaciones.map(a => {
      const fila = control(a.criterio + ' · ' + a.cita, a.valor, a.limite, a.unidad, a.ok, a.minimo, 3);
      return a.unidad === 'mm' ? deDetalle(fila) : fila;
    }),
    adicionales: '<h2>Conclusiones</h2><p>' + (r.avisos.length ? 'Revisar las observaciones antes de adoptar la cámara.' : 'Se cumplen las comprobaciones indicadas.') +
      (v ? ' Confirmar capacidad del receptor y protección contra erosión.' : ' Verificar la capacidad de la ventosa en catálogo.') + '</p>',
  });
}

module.exports = { campos, descarga, memoriaCamarasPurgaHtml, desarrolloPurga };
