const { DECISIONES_SIFON } = require('../calc/sifon');
const { vista3dSifon, figuraIsometrica } = require('./vista3d');
const { esc, num, fila, CSS_BASE, codigoDocumento, cabecera, tablaTrazabilidad, cuadroFirmas, pie } = require('./controlDocumento');

function resultadosSifon(r) {
  const { laderas, cauce, fondo, cotaMinima, cotaMaxima } = r.recubrimiento;
  return [
    ['Diámetro D', r.D, 'm'], ['Velocidad del barril', r.v, 'm/s'], ['Espejo normal T', r.T, 'm'],
    ['Transición exterior Le', r.Le, 'm'], ['Transición interior Li', r.Li, 'm'], ['Abertura vertical d', r.d, 'm'],
    ...r.secciones.map(({ numero, y }) => [`y${numero}${numero === 3 || numero === 4 ? ' (barril lleno)' : ''}`, y, 'm']),
    ['Transición de entrada hte', r.hte, 'm'], ['Entrada al barril he', r.he, 'm'],
    ['Fricción hf', r.hf, 'm'], ['Codos hcodos', r.hcodos, 'm'], ['Salida del barril hs', r.hs, 'm'],
    ['Transición de salida hts', r.hts, 'm'], ['Rejilla', r.hrejilla, 'm'], ['Válvulas de limpieza', r.hvalvulas, 'm'],
    ['Pérdidas totales hT', r.hT, 'm'], ['Desnivel disponible ΔZ', r.deltaZ, 'm'],
    ['Remanso y6 − yn', r.remanso, 'm'],
    ['Ahogamiento de entrada', r.ahogamientoEntrada, '%'], ['Ahogamiento de salida', r.ahogamientoSalida, '%'],
    ['Cota del fondo del barril', fondo, 'm'], ['Cota mínima por longitud', cotaMinima, 'm'],
    ['Cota máxima por recubrimiento', cotaMaxima, 'm'],
    ['Recubrimiento en laderas', laderas, 'm'], ['Recubrimiento bajo el cauce', cauce, 'm'],
    ...r.muros.map(({ nombre, altura, BL }) => [`Altura · ${nombre}`, altura, 'm', BL]),
  ].map(([nombre, valor, unidad, BL]) => [BL == null ? nombre : `${nombre} (BL ${num(BL, 3)} m)`,
    valor == null ? 'Sin dato' : num(valor, unidad === '%' ? 2 : 4), valor == null ? '' : unidad]);
}

function seccionSifon(r) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160" width="100%" height="100%">
    <circle cx="100" cy="70" r="49" fill="#D8EAF6" stroke="#0E1B26" stroke-width="2"/>
    <path d="M51 70v62 M149 70v62 M51 128h98 M47 132l8-8 M145 132l8-8"
      fill="none" stroke="#0E1B26" stroke-width="1"/>
    <text x="100" y="149" text-anchor="middle" font-size="12" fill="#0E1B26">Ø ${num(r.D, 4)} m</text>
    </svg>`;
}

function memoriaSifonHtml(r, meta = {}) {
  const titulo = 'Memoria de sifón invertido';
  const codigo = meta.codigo || codigoDocumento('SI', r.entrada ?? {});
  const tabla = (filas) => `<table>${filas.map((datos) => fila(...datos)).join('')}</table>`;
  const lista = (items) => `<ul>${items.map((texto) => `<li>${esc(texto)}</li>`).join('')}</ul>`;
  const e = r.entrada;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${titulo}</title>
    <style>${CSS_BASE} figure{text-align:center} svg{max-width:100%}</style></head><body>
    ${cabecera({ titulo, subtitulo: 'Barril circular a presión · Villón, cap. 8', codigo, meta })}
    ${r.ok ? `<h2>1. Datos</h2>${tabla([
      ['Caudal Q', num(e.Q), 'm³/s'], ['Solera b', num(e.b), 'm'], ['Talud Z', num(e.Z), 'H:1V'],
      ['Pendiente S', num(e.S, 6), 'm/m'], ['Manning canal', num(e.n, 4)],
      ...[6, 5, 2, 1].map((i) => [`Cota Z${i}`, num(e[`Z${i}`]), 'm']),
      ['Longitud L', num(e.L), 'm'], ['Talud del barril', num(e.talud), 'H:1V'], ['Quiebres', e.quiebres],
      ['Velocidad supuesta', num(e.vSupuesta), 'm/s'], ['Diámetro teórico', num(r.teorico, 4), 'm'],
      ...[['cotaTerreno', 'Cota del terreno', 'm'], ['cotaCauce', 'Cota del cauce', 'm'],
        ['An', 'Área neta de rejilla', 'm²'], ['Ag', 'Área bruta de rejilla', 'm²']]
        .filter(([clave]) => e[clave] != null).map(([clave, nombre, unidad]) => [nombre, num(e[clave]), unidad]),
    ])}
    <h2>2. Método y ecuaciones</h2>
    <p>Se fija y1 = yn por Manning. D se toma de la serie comercial más cercana a √(4Q/π·v supuesta), salvo diámetro indicado.
    Le = (T − D)/(2 tan 22.5°) y Li = 1.5 D. Se verifica 1.25 hf frente a ΔZ = Z6 − Z1.</p>
    <p>Con hv = v²/(2g) y H = Z + y + hv en superficie libre, se resuelve por bisección en la rama subcrítica.
    H2 = H1 + hts, H3 = H2 + hs, H4 = H3 + hf + hcodos, H5 = H4 + he y H6 = H5 + hte + h rejilla.</p>
    <p>hf = L·(v·n/(0.3969·D²ᐟ³))², he = Ke·hv, hcodos = N·0.25·√(Δ/90°)·hv y hs = 0.0508·|v − v2|<sup>1.919</sup>.
    hts = 0.20·(hv2 − hv1), hte = 0.10·(hv5 − hv6). Los muros se calculan como y + BL según USBR.</p>
    <p>Las cotas de terreno y cauce se refieren a las secciones de control sobre el tramo bajo.
    El fondo admisible allí queda limitado por la cota superior menos el recubrimiento requerido y el diámetro.</p>
    <h2>3. Resultados</h2>${tabla(resultadosSifon(r))}
    <h3>Cargas por sección</h3><table><tr><th>Sección</th><th>Energía (m)</th><th>Cota piezométrica (m)</th></tr>
    ${r.secciones.map(({ numero, H, piezometrica }) => `<tr><td>${numero}</td><td>${num(H, 4)}</td><td>${num(piezometrica, 4)}</td></tr>`).join('')}</table>
    ${figuraIsometrica(vista3dSifon(r))}
    <h2>4. Decisiones sobre erratas y criterios</h2>${lista(DECISIONES_SIFON)}
    <h2>5. Verificaciones y trazabilidad</h2>${lista(r.avisos.slice(DECISIONES_SIFON.length))}
    ${tablaTrazabilidad([
      { dato: 'Ke', valor: num(e.Ke, 3), fuente: 'Villón, p. 140', estado: 'SELECCIONADO' },
      { dato: 'n del barril', valor: num(e.nBarril, 4), fuente: 'El libro no da valor', estado: 'SELECCIONADO' },
      { dato: 'Diámetro', valor: num(r.D, 4), fuente: e.D == null ? 'Serie comercial, criterio de p. 145' : 'Dato de entrada', estado: 'SELECCIONADO' },
    ])}
    <h2>6. Validación</h2><p>Ejemplo de p. 153 con referencias derivadas de las ecuaciones.</p>
    <h2>7. Alcance</h2><p>Dimensionamiento hidráulico. El espesor de tubo y muros corresponde al diseño estructural.</p>
    ${cuadroFirmas(meta)}` : `<h2>Errores</h2>${lista(r.errores)}`}
    ${pie(codigo, meta)}</body></html>`;
}

module.exports = { memoriaSifonHtml, resultadosSifon, seccionSifon };
