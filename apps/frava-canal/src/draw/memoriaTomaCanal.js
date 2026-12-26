const { desarrolloTomaCanal } = require('./desarrolloObras');
const { vista3dTomaCanal, figuraIsometrica } = require('./vista3d');
const { esc, num, fila, documentoHtml, control, codigoDocumento, tablaTrazabilidad } = require('./controlDocumento');

function resultadosTomaCanal(r, memoria = false) {
  return [
    ['Tirante principal y₁', r.y1, 'm'], ['Tirante lateral y₂', r.y2, 'm'],
    ['Espejo lateral T₂', r.T2, 'm'], ['Área requerida', r.areaRequerida, 'm²'],
    ['Diámetro calculado', r.Dcalc, 'm'], [`Diámetro comercial (${r.pulgadas}″)`, r.D, 'm'],
    ['Área del tubo', r.area, 'm²'], ['Velocidad v', r.v, 'm/s'], ['Carga de velocidad hv', r.hv, 'm'],
    ['Pérdida Δh', r.dh, 'm'], ['Sme · ec. 10.9', r.sumergencias.ec10_9, 'm'],
    ['Sme · ec. 10.10', r.sumergencias.ec10_10, 'm'], ['Sme adoptada', r.Sme, 'm'],
    ['Sms', r.Sms, 'm'], ['Ancho de caja B', r.B, 'm'], ['Carga sobre la caja h', r.h, 'm'],
    ['SLAC', r.SLAC, 'm'], ['SLAL', r.SLAL, 'm'],
    ...[['A', 'A'], ['B', 'B'], ['B′', 'B2'], ['C', 'C'], ['D', 'D'], ['E', 'E']]
      .map(([rotulo, clave]) => [`Cota ${rotulo}`, r[`cota${clave}`], 'm']),
    ['Longitud del tubo L', r.entrada.L, 'm'], ['Longitud de Hinds', r.LHinds, 'm'],
    ['Longitud de salida', r.Lsalida, 'm'], ['Pendiente absoluta de salida', r.pendiente, 'm/m'],
    ['Bordo libre principal', r.BL1, 'm'], ['Bordo libre lateral', r.BL2, 'm'],
    ...r.muros.map(({ nombre, altura }) => [`Altura de muro · ${nombre}`, altura, 'm']),
  ].map(([nombre, valor, unidad]) => [nombre, num(valor, memoria ? (unidad === 'm' ? 3 : 4) : 5), unidad]);
}

function memoriaTomaCanalHtml(r, meta = {}) {
  const titulo = 'Memoria de toma de canal a canal';
  const codigo = meta.codigo || codigoDocumento('TC', r.entrada ?? {});
  const tabla = (filas) => `<table>${filas.map((datos) => fila(...datos)).join('')}</table>`;
  const lista = (items) => `<ul>${items.map((texto) => `<li>${esc(texto)}</li>`).join('')}</ul>`;
  const canal = ({ Q, b, z, S, n }) => [
    ['Caudal Q', num(Q), 'm³/s'], ['Solera b', num(b), 'm'], ['Talud z', num(z), 'H:1V'],
    ['Pendiente S', num(S, 4), 'm/m'], ['Manning n', num(n, 4)],
  ];
  const e = r.entrada;
  return documentoHtml({ titulo, subtitulo: 'Regulador de cabecera · Villón, cap. 10 · criterios USBR', codigo, meta,
    css: `figure{text-align:center} svg{max-width:100%}`,
    avisos: r.avisos,
    valido: r.ok,
    resumen: r.ok ? [5, 14, 7].map(i => resultadosTomaCanal(r, true)[i]) : [],
    controles: r.ok ? [control('Pendiente de salida · Villón cap. 10', r.pendiente, 1 / 4, 'm/m', r.pendiente <= 1 / 4, false, 4)] : [],
    adicionales: r.ok ? `${tablaTrazabilidad(r.coeficientes.map(c => typeof c.valor === 'number' ? { ...c, valor: num(c.valor, 4) } : c))}
    <h2>Validación</h2><p>Enunciado de la p. 181 y resultados derivados de las ecuaciones.
    El cálculo abarca el dimensionamiento hidráulico de una toma con una compuerta.</p>` : '',
    secciones: r.ok ? `<h2>Datos de entrada</h2>
    <h3>Canal principal</h3>${tabla([...canal(e.principal), ['Fondo', num(e.principal.fondo), 'm']])}
    <h3>Canal lateral</h3>${tabla(canal(e.lateral))}
    <h3>Tubería</h3>${tabla([['L', num(e.L), 'm'], ['Manning n', num(e.nTubo, 4)], ['Ke', num(e.Ke, 4)]])}
    <h2>Método y ecuaciones</h2>
    <p>Se calcula el tirante normal por Manning en cada canal. Con el caudal lateral Q, A requerida = Q/1.07
    (ec. 10.7) y D calculado = √(4A/π) (ec. 10.8). Para cada diámetro comercial se recalcula A = πD²/4
    y v = Q/A. Se selecciona el menor diámetro con v ≤ 1.07 m/s y se calcula hv = v²/(2g).</p>
    ${tabla(r.candidatos.map(({ pulgadas, v, cumple }) => [`${pulgadas}″ · ${cumple ? 'Elegido' : 'Rechazado'}`, num(v, 4), 'm/s']))}
    <p>Ec. 10.5. Δh = (1 + Ke + 124.579·n²·L/D^1.333)·hv.
    Ke = 0.50 corresponde a la entrada con arista en ángulo recto (tabla 10.1).</p>
    ${r.dhEc10_6 === null ? '' : `<p>Ec. 10.6 (n = 0.015 y Ke = 0.5). Δh = (1.5 + 0.028·L/D^1.333)·hv = ${num(r.dhEc10_6, 4)} m.</p>`}
    <p>Sme = D (ec. 10.9) o 1.78·hv + 0.0762 m (ec. 10.10). El libro presenta ambas opciones sin expresar
    preferencia. Se adopta por defecto la ec. 10.10, aplicada en el ejemplo de la p. 179. Sms = 0.0762 m.</p>
    <p>B = D + 0.305 m (ec. 10.11). h = (Q/(1.84·B))^(2/3) (ec. 10.12, según la imagen de la p. 180).</p>
    <p>SLAC = fondo principal + y₁. A = SLAC − h. B = SLAC − Sme − D. B′ = B + D. C = B − 0.1016 m.
    SLAL = SLAC − Δh. D (cota) = SLAL − Sms − diámetro. E = SLAL − y₂.</p>
    <p>Longitud de salida = máx((T₂ − D)/(2·tan 22.5°), 1.525 m). Se verifica |cota D − cota E|/longitud ≤ 1/4.
    Los muros se obtienen con el bordo libre USBR. Caja: SLAC − cota C + BL₁. Salida: y₂ + BL₂.</p>
    ${desarrolloTomaCanal(r)}
    <h2>Resultados</h2>${tabla(resultadosTomaCanal(r, true))}${figuraIsometrica(vista3dTomaCanal(r))}` : `<h2>Errores</h2><ul>${r.errores.map(m => '<li>' + esc(m) + '</li>').join('')}</ul>`,
  });
}

module.exports = { memoriaTomaCanalHtml, resultadosTomaCanal };
