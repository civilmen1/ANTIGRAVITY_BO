const { deDetalle, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { zonas } = require('../calc/sinVigas');
const { controlLosa, controlFlexion, documentoLosa } = require('./documentoLosa');

function resumenSinVigas(d, r) {
  const filas = [], controles = [];
  const dato = (nombre, valor, unidad, dec = 2) => filas.push([nombre, num(valor, dec), unidad]);
  const detalle = (nombre, valor, limite, unidad, minimo = false) => controles.push(deDetalle(
    controlLosa(nombre, valor, limite, unidad, minimo ? valor >= limite : valor <= limite, minimo)));
  if (r.abaco) {
    filas.push(['Ábaco · clase', r.abaco.califica ? 'Ábaco' : 'Descolgado para cortante']);
    dato('Peso mayorado del ábaco repartido', r.abaco.qEquivalente, 'kN/m²');
  }
  dato('Peso propio', r.pesoPropio, 'kN/m²');
  dato('Carga mayorada qu', r.qu, 'kN/m²');
  dato('Espesor mínimo', r.hMinimo, 'mm');
  dato('Canto de punzonamiento', r.dPunzonamiento, 'mm');
  dato('Uso máximo vu/φvc', r.uso, '–');
  dato('Gancho de borde ldh', r.ldh, 'mm');
  dato('Empalme inferior clase B', r.empalme, 'mm');
  controles.push(deDetalle(controlLosa('Espesor · tabla C.9.5(c)', d.h, r.hMinimo, 'mm', r.cumpleEspesor, true)));
  detalle('Relación de luces · C.13.6.1', r.relacion, 2, '');
  detalle('Carga viva · C.13.6.1', d.cargaViva, 2 * r.muerta, 'kN/m²');
  for (const e of r.direcciones) {
    const id = 'D' + e.direccion + ' ';
    detalle(id + 'vanos · C.13.6.1', e.vanos, 3, 'ud', true);
    dato(id + 'luz libre', e.ln, 'm', 3);
    dato(id + 'canto útil', e.d, 'mm', 1);
    if (r.abaco) dato(id + 'canto negativo de columna', e.dNeg, 'mm');
    dato(id + 'momento estático', e.Mo, 'kN·m');
    if (e.extremo) dato(id + 'espacio de gancho tras descontar recubrimiento', e.c - d.recubrimiento, 'mm', 1);
    if (e.gancho) filas.push([id + 'gancho de borde', e.gancho.angulo + '°, alto ' + e.gancho.alto + ' de ' + num(e.gancho.libre, 0) + ' disponibles', 'mm']);
    for (const [nombre, f] of Object.entries(e.franjas)) {
      dato(id + 'ancho de franja ' + nombre, f.ancho, 'mm', 1);
      for (const [k, zona] of Object.entries(zonas)) {
        const a = f[k];
        if (!a) continue;
        const titulo = id + nombre + ', ' + zona;
        dato(titulo + ' · M', a.M, 'kN·m');
        dato(titulo + ' · As requerido', a.AsReq, 'mm²', 1);
        dato(titulo + ' · As adoptado', a.As, 'mm²', 1);
        dato(titulo + ' · As provisto', a.AsProvisto, 'mm²', 1);
        filas.push([titulo, a.s ? a.barras + ' Ø' + d.diametro + ' c/' + a.s + ' mm' : 'Sin armado viable']);
        controles.push(controlFlexion(titulo, a.bordeAbaco ? { ...a, cumple: a.cumpleCara } : a, 'kN·m'));
        if (a.bordeAbaco) {
          controles.push(controlFlexion(titulo + ', borde del ábaco', a.bordeAbaco, 'kN·m'));
          dato(titulo + ', borde del ábaco · As', a.bordeAbaco.As, 'mm²');
        }
      }
    }
    const { Vu, phiVc, cumple } = e.cortante;
    const sitio = e.cortante.seccion === 'columna' ? ' en columna' : ' en borde del ábaco';
    controles.push(controlLosa(id + 'viga ancha' + (r.abaco ? sitio : '') + ' · C.11.11.1.1', Vu, phiVc, 'kN', cumple));
    const L = e.longitudes;
    filas.push([id + 'superiores de columna', [L.larga, L.corta].map(x => num(x, 3)).join(' / '), 'm']);
    dato(id + 'superiores centrales', L.central, 'm', 3);
    dato(id + 'retiro inferior central', L.retiro, 'm', 3);
  }
  for (const c of r.columnas) {
    const nombre = 'Columna ' + c.tipo + (c.direccion ? ' ' + c.direccion : '');
    for (const perimetro of [c, c.bordeAbaco].filter(Boolean)) {
      const exterior = perimetro !== c;
      const titulo = nombre + (exterior ? ', borde del ábaco' : '');
      const cita = exterior ? 'C.11.11.1.2(b)' : 'C.11.11.7';
      const { bo, Vu, phiVc, vuMax, phiVn, limite, transferencias } = perimetro;
      dato(titulo + ' · bo', bo, 'mm', 1);
      dato(titulo + ' · Vu', Vu, 'kN');
      dato(titulo + ' · φVc', phiVc, 'kN');
      dato(titulo + ' · vu máximo', vuMax, 'MPa', 3);
      controles.push(controlLosa(titulo + ' · ' + cita, vuMax, phiVn, 'MPa', vuMax <= phiVn, false, 3));
      if (transferencias.some(t => t.modo === 'flexion')) controles.push(controlLosa(
        titulo + ' γf = 1 · C.13.5.3.3(a)', Vu, limite, 'kN', Vu <= limite));
    }
    for (const t of c.transferencias) {
      const id = nombre + ', D' + t.direccion;
      filas.push([id, t.modo === 'flexion' ? 'Flexión' : 'Excentricidad']);
      dato(id + ' · γf', t.gammaF, '–', 3);
      dato(id + ' · γv', t.gammaV, '–', 3);
      dato(id + ' · vu', t.vu, 'MPa', 3);
      dato(id + (r.abaco ? ' · γf máximo × M' : ' · γf M'), t.Mf, 'kN·m');
      dato(id + ' · ancho', t.ancho, 'mm', 1);
      dato(id + ' · As disponible', t.AsDisponible, 'mm²', 1);
      dato(id + ' · barras extra', t.barrasExtra, 'ud', 0);
      controles.push(controlLosa(id + ' transferencia · C.13.5.3.4', t.AsProvisto, t.AsReq, 'mm²',
        t.AsDisponible > 0 && t.AsReq != null && t.AsProvisto >= t.AsReq - 1e-6, true, 1),
      deDetalle(controlLosa(id + ' ductilidad · C.10.3.5', t.et, .004, '', t.et >= .004, true, 5)));
    }
  }
  return { filas, controles };
}

function memoriaSinVigasHtml(d, r, meta) {
  const califica = r.abaco?.califica;
  return documentoLosa('sinVigas', d, r, meta, resumenSinVigas(d, r), [
    ...(r.abaco ? [
      'C.13.2.5 y C.13.2.6, p. 263. Para calificar se exige proyección ≥ h/4 y ambos lados ≥ un tercio de su luz. El vuelo debe cubrir la proyección y dp/2.',
      'C.13.6.1.5. Para Mo y viga ancha se reparte el peso del ábaco en el panel. En la columna se descuenta el peso dentro del perímetro. En el borde del ábaco se suma todo su peso mayorado (C.11.11.1.2(a) y (b), p. 215).',
      'C.13.5.3.2. Se arma una vez con el mayor γf de los dos perímetros. Si califica, se usa el espesor total y se limita el ancho a la huella disponible.',
    ] : []),
    ...(califica ? ['C.13.3.7, p. 264. El negativo de columna usa la compresión dentro del ábaco. En el borde se comprueba la losa sola con las barras largas y la parte desarrollada de las cortas (C.12.2.2).'] : []),
    'C.9.5.3.2 y tabla C.9.5(c), pp. 144–145. Interpolación lineal de espesores con la mayor luz libre. Mínimo ' + (califica ? 100 : 125) + ' mm.',
    'C.13.6.1–6, pp. 272–277. Método directo con βt = 0. Mo = ' + (r.abaco ? 'qm' : 'qu') + '·lt·máx(ln, 0.65·l)²/8. Se muestran momentos absolutos en el ancho completo de cada franja.',
    'C.7.12.2.1 y C.13.3.1–2, p. 263. As ≥ ρbh. Separación hasta mín(2h, 450) mm, redondeada hacia abajo a 10 mm. Se exige s ≥ Ø + máx(25, Ø) por C.7.6.1, p. 107.',
    'C.11.11.1, p. 215. Viga ancha ' + (r.abaco ? 'junto a la columna y a d del ábaco. Rige el mayor Vu/φVc.' : 'a d de la cara.') + ' El incremento (0.70 − 0.26)Mo/ln en el apoyo interior se obtiene por equilibrio del vano extremo.',
    'Punzonamiento a d/2. C.11-31 a C.11-33, p. 216. Se toma la menor resistencia y φ = 0.75. C.11.11.7, pp. 225–226. J suma las inercias de n lados longitudinales y m transversales respecto al centroide propio.',
    'C.13.6.3.6, p. 275 y C.13-7, p. 278. Transferencia normal al borde de 0.30 Mo con el ancho aferente. En las demás direcciones se usa el desequilibrio de carga viva con vanos iguales.',
    'C.13.5.3, pp. 268–270. γv = 1 − γf. Se toma el máximo absoluto de Vu/Ac ± γv·M·c/J en las dos caras. El acero de γf M se concentra en c + 3h o c + 1.5h junto al borde paralelo.' + (califica ? ' Aquí h incluye la proyección y el ancho se limita a la huella del ábaco.' : '') + ' Si falla la excentricidad normal al borde se admite γf = 1 con Vu ≤ 0.75φVc.',
    'Figura C.13.3.8, p. 266. Superiores desde la cara, mitad de columna a ' + (califica ? '0.33' : '0.30') + ' ln y resto a 0.20 ln, centrales a 0.22 ln. Inferiores de columna continuas, mitad central continua y resto hasta 0.15 ln del eje interior. Entrega exterior de 150 mm.',
    'C.13.3.4 y C.13.3.8.5, p. 265. Gancho superior de borde de 90° si cabe en el espesor y de 180° si no (C.7.1, p. 103). Empalme inferior clase B con separación libre al menos igual a Ø.',
  ]);
}

module.exports = { resumenSinVigas, memoriaSinVigasHtml };
