const { esc, num, CSS_BASE, cabecera, cuadroFirmas, codigoDocumento, pie } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { expo } = require('../../app.json');
const { nombres, reglas } = require('../calc/resistenciaMedia');
const { fuentes } = require('../calc/tablas');
const { base, exposicionBase } = require('../calc/mezcla');
const { campos, valor } = require('../ui/datos');
const { OBRAS } = require('../ui/menu');
const filas = require('./filas');

const metodo = [
  'ACI 318-08 según NSR-10 C.5.3, pp. 82–84 del PDF. Sin registro suficiente, f’cr = f’c + 7 para f’c < 21 MPa, f’c + 8.3 entre 21 y 35 MPa y 1.10·f’c + 5 por encima. APNB 1225001-2 R5.4.1, pp. 34–35, usa f’c + 8.5 solo hasta 35 MPa.',
  'Con desviación y n ≥ 15, ACI y APNB R5.3.2 usan el mayor de f’c + 1.34s y f’c + 2.33s − 3.5 (para más de 35 MPa, el segundo es 0.90f’c + 2.33s). s = desviación × factor interpolado de C.5.3.1.2 (15/20/25/30 ensayos → 1.16/1.08/1.03/1). Desde 30, factor 1.',
  'Terminología CBH-87 (UPV y CHARCAS). fcm en MPa según ejecución media, buena o muy buena, respectivamente, es 1.50fck + 2, 1.35fck + 1.5 o 1.20fck + 1.',
  'Agua W sin aire · ' + fuentes.agua_sin_aire + '. Con aire · ' + fuentes.agua_con_aire + '. Para grava rodada se descuentan 18 o 15 kg/m³ respectivamente antes de reducir por aditivo (Videla, nota de tabla 31).',
  'Aire · ' + fuentes.aire + '. Asentamiento · ' + fuentes.asentamiento + '. a/c por interpolación · ' + fuentes.ac + '. Durabilidad · NSR-10 C.4.3.1 y C.4.4.1, PDF pp. 72–75. C = máx(Cmín, W / mín(a/c por resistencia, a/c máxima)).',
  'TMN ≤ mín(dimensión mínima/5, 3·separación libre/4, espesor de losa/3), según geometría disponible (ACI 318-08 §3.3.2). Grava seca G = volumen interpolado por finura × (1 + ajuste/100) × peso compactado. Fuente · ' + fuentes.volumenGrueso + '.',
  'Arena seca A = ρa·(1 − W/1000 − C/ρc − G/ρg − aire/100). Por peso, A = densidad fresca − W − C − G (' + fuentes.densidadFresca + '). Los datos de ensayo sustituyen los valores tabulados correspondientes.',
  'CHARCAS, hoja Método ACI. Para cada árido de masa seca M, masa húmeda = M·(1 + humedad/100). Agua por añadir = W − Σ M·(humedad − absorción)/100. Por bolsa se multiplica por 50/C. Litros sueltos = 1000·M·50/(C·peso suelto). Totales por volumen con desperdicio y bolsas redondeadas hacia arriba.',
];

function grafico(d, r) {
  const grises = ['#fff', '#555', '#111', '#ddd', '#999'];
  const series = reglas.map(k => {
    const q = r.dosificaciones[k];
    return q && [r.agua, 1000 * q.cemento / (d.pesoEspecificoCemento ?? 3150), 10 * r.aire,
      1000 * q.volumenArena, 1000 * q.gravaSeca / d.grava.pesoEspecifico];
  });
  const escala = 510 / Math.max(1000, ...series.map(s => s ? s.reduce((a, b) => a + b, 0) : 0));
  const barras = series.map((serie, i) => {
    let x = 134;
    const tramos = serie?.map((v, j) => {
      const ancho = v * escala;
      const rect = '<rect x="' + x + '" width="' + ancho + '" height="21" fill="' + grises[j] + '" stroke="black"/>';
      x += ancho;
      return rect;
    }).join('');
    // Se rotulan bajo la barra para que incluso el aire (desde 0.5 %) sea legible.
    const rotulos = ['Agua', 'Cemento', 'Aire', 'Arena', 'Grava'].map((nombre, j) =>
      '<text x="' + (134 + j * 103) + '" y="40">' + nombre + ' ' + num(serie?.[j], 1) + '</text>');
    return '<g transform="translate(0 ' + (i * 57 + 5) + ')"><text y="16">' + nombres[reglas[i]] +
      '</text>' + (tramos ? tramos + rotulos.join('') : '<text x="134" y="16">Sin dosificación</text>') + '</g>';
  });
  return '<figure><figcaption>Volúmenes absolutos en L por m³ · componentes de izquierda a derecha</figcaption>' +
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 650 172" width="100%" font-size="13">' +
    barras.join('') + '</svg></figure>';
}

function entradas(d, multiple) {
  const efectivos = { ...base, ...d, exposicion: { ...exposicionBase, ...d.exposicion } };
  const tabla = [];
  for (const [ruta, nombre, unidad, lista] of campos) {
    if (multiple && ['fc', 'uso'].includes(ruta)) continue;
    const v = valor(efectivos, ruta) ?? (/\.(humedad|absorcion)$/.test(ruta) ? 0 : undefined);
    const texto = lista?.find(([k]) => k === (v ?? null))?.[1] ?? v;
    if (texto != null) tabla.push([nombre, texto, unidad, valor(d, ruta) === undefined ? 'Por defecto · FRAVA Mezclas' : 'Ingresado']);
  }
  return tablaVial(tabla, ['Dato', 'Valor', 'Unidad', 'Origen']);
}

function documentoMezclas(casos, datos = {}) {
  const multiple = casos.length > 1;
  const { entrada: d, resultado: r } = casos[0];
  const { id, titulo } = OBRAS.find(o => o.id === (multiple ? 'catalogo' : 'diseno'));
  const meta = { ...datos, proyecto: datos.proyecto || 'Mezclas', version: expo.version };
  const codigo = codigoDocumento(id, casos.map(c => c.entrada)).replace(/^FC-/, 'FMZ-');
  const inicio = cabecera({ titulo, subtitulo: 'Dosificación de hormigones', codigo, meta })
    .replace('colspan="3">FRAVA Canal v', 'colspan="3">FRAVA Mezclas v');
  const firmas = cuadroFirmas(meta).replace('Cálculo: FRAVA Canal v', 'Cálculo: FRAVA Mezclas v').replace('<h2>8.', '<h2>6.');
  const regla = d.regla ?? 'aci';
  const resultados = multiple ? tablaVial(filas.catalogo(casos), filas.columnas) :
    tablaVial(filas.comparacion(r), filas.cabecera, 'comparacion') + grafico(d, r);
  const controles = casos.flatMap(c => filas.verificaciones(c).map(([t, ...resto]) =>
    [(multiple ? 'H-' + c.entrada.fc + ' · ' : '') + t, ...resto]));
  const mensajes = casos.flatMap(c => c.avisos.map(a => (multiple ? 'H-' + c.entrada.fc + ' · ' : '') + a));
  return `<!doctype html><html lang="es-BO"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
    <style>${CSS_BASE} svg{display:block} h3{break-after:avoid} td,th,.eq{overflow-wrap:anywhere} figure{margin:14px 0} .comparacion tr>:nth-child(${3 + reglas.indexOf(regla)}){font-weight:bold;border-left:2px solid}</style></head>
    <body>${inicio}<h2>1. Datos de entrada</h2><h3>Datos generales</h3>${entradas(d, multiple)}
    <h2>2. Método y ecuaciones</h2>${metodo.map(m => '<p class="eq">' + esc(m) + '</p>').join('')}
    <h2>3. Resultados</h2><p>Regla elegida · ${nombres[regla]} · Materiales en kg/m³. Agua de diseño ${num(r.agua, 1)} kg/m³,
    aire ${num(r.aire, 1)} %, grava compactada ${num(r.volumenGrava)} m³/m³. a/c máxima ${num(r.acMaximo)}.</p>${resultados}
    <h2>4. Verificaciones</h2>${tablaVial(controles, ['Comprobación', 'Límite', 'Estado'])}
    <h2>5. Observaciones</h2><ul>${[...mensajes, ...r.notas].map(m => '<li>' + esc(m) + '</li>').join('')}</ul>
    ${firmas}${pie(codigo, meta).replace('</footer>', ' · FRAVA Mezclas v' + expo.version + '</footer>')}</body></html>`;
}

module.exports = { documentoMezclas };
