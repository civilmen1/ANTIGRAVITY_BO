const { desarrolloPuenteCanal } = require('./desarrolloObras');
const { TIPOS_PERDIDA } = require('../calc/transiciones');
const { svgSeccion } = require('./seccion');
const { vista3dPuenteCanal, figuraIsometrica } = require('./vista3d');
const { esc, num, fila, documentoHtml, control, codigoDocumento, tablaTrazabilidad } = require('./controlDocumento');

function resultadosPuenteCanal(r, memoria = false) {
  const decimales = memoria ? 3 : 4;
  return [
    ['Tirante normal yn', num(r.yn, decimales), 'm'],
    ['Ancho crítico', num(r.bCritico, decimales), 'm'],
    ['Ancho del conducto b', num(r.b), 'm'],
    ['Longitud de cada transición Lₜ', num(r.Lt, decimales), 'm'],
    ...r.secciones.map(({ numero, y }) => [`Tirante y${numero}`, num(y, decimales), 'm']),
    ['Remanso y₁ − y₄', num(r.remanso, decimales), 'm'],
    ...r.muros.map(({ nombre, altura }) => [nombre, num(altura), 'm']),
    ['Bordo libre del conducto', num(r.BL), 'm'],
    ['Bordo libre del canal', num(r.BLcanal), 'm'],
  ];
}

function seccionPuenteCanal(r) {
  const [muro] = r.muros;
  return svgSeccion({ seccion: 'rectangular', b: r.b, T: r.b, Tcorona: r.b, H: muro.altura, y: muro.tirante,
    entrada: { z: 0, revestimiento: 'tierra' } });
}

function memoriaPuenteCanalHtml(r, meta = {}) {
  const titulo = 'Memoria de puente canal';
  const codigo = meta.codigo || codigoDocumento('PC', r.entrada ?? {});
  const tabla = (filas) => `<table>${filas.map((datos) => fila(...datos)).join('')}</table>`;
  const lista = (items) => `<ul>${items.map((texto) => `<li>${esc(texto)}</li>`).join('')}</ul>`;
  const e = r.entrada;
  return documentoHtml({ titulo, subtitulo: 'Acueducto rectangular en régimen subcrítico', codigo, meta,
    css: `figure{text-align:center} svg{max-width:100%}`,
    avisos: r.avisos,
    valido: r.ok,
    resumen: r.ok ? [2, 3, 0].map(i => resultadosPuenteCanal(r, true)[i]) : [],
    controles: r.ok ? [control('Remanso · Villón p. 127', r.remanso, 0.10 * r.BLcanal, 'm', r.remanso <= 0.10 * r.BLcanal ? 'Cumple' : 'Aviso', false, 4)] : [],
    adicionales: r.ok ? `${tablaTrazabilidad(r.coeficientes.map(({ nombre, valor, fuente, estado }) =>
      ({ dato: nombre, valor: num(valor, 4), fuente, estado })))}
    <h2>Validación</h2>
    <p>Referencia derivada de las ecuaciones con datos complementarios para el enunciado de p. 132 (F-7.1).</p>
    <h2>Alcance</h2><p>Dimensionamiento hidráulico del conducto rectangular y sus transiciones. Pilas esquemáticas.</p>` : '',
    secciones: r.ok ? `<h2>Datos de entrada</h2>${tabla([
      ['Caudal', num(e.Q), 'm³/s'], ['Solera del canal', num(e.b_canal), 'm'], ['Talud', num(e.Z), 'H:1V'],
      ['Pendiente', num(e.S, 4), 'm/m'], ['Manning del canal', num(e.n, 4)],
      ['Longitud del conducto', num(e.L_conducto), 'm'], ['Manning del conducto', num(e.n_conducto, 4)],
      ['Cota inicial', num(e.cota1), 'm'], ['Tipo de transición', TIPOS_PERDIDA[e.tipoPerdida].nombre],
    ])}
    <h2>Método y ecuaciones</h2><div class="eq">
      <p>Villón, cap. 7, pp. 125–128. La sección 4 se fija en el tirante normal de Manning.
      Con hᵥ = v²/(2g), E₄ = y₄ + hᵥ₄. La ec. (7.3) da b crítico = √(27Q²/(8gE₄³)).
      La longitud de cada transición es Lₜ = (T₁ − b)/(2 tan 22.5°).</p>
      <p>Se resuelven por bisección las ecuaciones (7.4) a (7.6), pp. 130–131, de aguas abajo a aguas arriba:</p>
      <p>S·Lₜ + y₃ + hᵥ₃ = E₄ + Ks·(hᵥ₃ − hᵥ₄).</p>
      <p>S·L + y₂ + hᵥ₂ = y₃ + hᵥ₃ + Sₑ·L, con Sₑ = (n·v̄/R̄²ᐟ³)² y promedios entre 2 y 3.</p>
      <p>S·Lₜ + y₁ + hᵥ₁ = y₂ + hᵥ₂ + Ke·(hᵥ₂ − hᵥ₁).</p>
      <p>Las cotas de fondo siguen S. Las paredes del conducto se dimensionan con máx(y₂, y₃) + BL
      y los muros de transición con y₁ + BL.</p>
    </div>
    ${desarrolloPuenteCanal(r)}
    <h2>Resultados</h2>${tabla(resultadosPuenteCanal(r, true))}
    <h3>Cotas y régimen por sección</h3>
    <table><tr><th>Sección</th><th>Distancia (m)</th><th>Fondo (m)</th><th>Agua (m)</th><th>Froude</th></tr>
      ${r.secciones.map(({ numero, x, fondo, y, Fr }) => `<tr><td>${numero}</td><td>${num(x, 3)}</td>
        <td>${num(fondo)}</td><td>${num(fondo + y)}</td><td>${num(Fr, 3)}</td></tr>`).join('')}</table>
    <figure>${seccionPuenteCanal(r)}<figcaption>Sección del conducto al tirante máximo</figcaption></figure>
    ${figuraIsometrica(vista3dPuenteCanal(r))}` : `<h2>Errores</h2><ul>${r.errores.map(m => '<li>' + esc(m) + '</li>').join('')}</ul>`,
  });
}

module.exports = { memoriaPuenteCanalHtml, resultadosPuenteCanal, seccionPuenteCanal };
