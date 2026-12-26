const { desarrolloDesarenador } = require('./desarrolloObras');
const { vista3dDesarenador, fondoDesarenador, figuraIsometrica } = require('./vista3d');
const { esc, num, fila, documentoHtml, control, codigoDocumento, tablaTrazabilidad } = require('./controlDocumento');

const METODOS_LONGITUD = {
  simple: 'Sedimentación simple', levin: 'Levin–Bestelli', eghiazaroff: 'Eghiazaroff', K: 'Coeficiente K',
};

function resultadosDesarenador(r, memoria = false) {
  const { caidas, longitudes, vertedero } = r;
  return [
    ['Velocidad horizontal v', num(r.v, 4), 'm/s'],
    ['w de Arkhangelski', num(caidas.arkhangelski, 4), 'm/s'],
    ['w de Owens', caidas.owens == null ? 'Sin dato tabulado' : num(caidas.owens, 4), 'm/s'],
    ['w de Scotti–Foglieni', num(caidas.scottiFoglieni, 4), 'm/s'],
    ['w de diseño', num(r.w, 4), 'm/s'],
    ['Tiempo de caída t', num(r.t), 's'], ['Volumen requerido V', num(r.V), 'm³'],
    ['Volumen b·h·L', num(r.capacidad), 'm³'],
    ...Object.entries(METODOS_LONGITUD).map(([clave, nombre]) => [nombre, num(longitudes[clave]), 'm']),
    ['Método adoptado', METODOS_LONGITUD[r.adoptado]], ['Longitud de cámara L', num(r.L), 'm'],
    ['Ancho de cámara b', num(r.b), 'm'],
    ['Tirante normal de llegada', num(r.yLlegada), 'm'], ['Espejo de llegada T₂', num(r.T2), 'm'],
    ['Transición Lₜ', num(r.Lt), 'm'],
    ['Longitud de arco Lᵥ', num(vertedero.Lv), 'm'], ['Ángulo α', num(vertedero.alfa, 2), '°'],
    ['Radio R', num(vertedero.R), 'm'], ['Proyección longitudinal L₁', num(vertedero.L1), 'm'],
    ['Longitud media L̄', num(vertedero.Lmedia), 'm'], ['Carga sobre vertedero', num(vertedero.carga), 'm'],
    ['Longitud total Lₜₒₜ', num(r.LT), 'm'], ['Caída del fondo ΔZ', num(r.deltaZ), 'm'],
    ['Profundidad frente a compuerta H', num(r.H), 'm'],
    ['Altura de cresta h꜀', num(r.hc), 'm'], ['Caudal de lavado', num(r.Qlavado), 'm³/s'],
    ['Lado de compuerta l', num(r.l, memoria ? 3 : 2), 'm'], ['Carga al centro de la compuerta', num(r.cargaLavado), 'm'],
    ['Velocidad de lavado', num(r.vs), 'm/s'], ['Bordo libre BL', num(r.BL), 'm'],
    ['Altura de muro frente a compuerta', num(r.alturaMuro), 'm'],
  ];
}

function seccionDesarenador(r) {
  const k = Math.min(280 / r.b, 108 / (r.h + r.BL));
  const puntos = (coords) => coords.map(([x, z]) => `${160 + x * k},${14 + (r.BL - z) * k}`).join(' ');
  const fondo = fondoDesarenador(r);
  const izquierda = -r.b / 2, derecha = r.b / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="134" viewBox="0 0 320 134"
    role="img" aria-label="Sección transversal de la cámara">
    <polygon points="${puntos([[izquierda, 0], ...fondo, [derecha, 0]])}" fill="#D8EAF6" stroke="#0B6AA8"/>
    <polyline points="${puntos([[izquierda, r.BL], ...fondo, [derecha, r.BL]])}" fill="none" stroke="#A8571B" stroke-width="3"/>
  </svg>`;
}

function memoriaDesarenadorHtml(r, meta = {}) {
  const titulo = 'Memoria de desarenador';
  const codigo = meta.codigo || codigoDocumento('DS', r.entrada ?? {});
  const lista = (items) => `<ul>${items.map((texto) => `<li>${esc(texto)}</li>`).join('')}</ul>`;
  const tabla = (filas) => `<table>${filas.map((datos) => fila(...datos)).join('')}</table>`;
  const datos = r.ok ? [
    ['Caudal Q', num(r.Q), 'm³/s'], ['Diámetro d', num(r.entrada.d), 'mm'],
    ['Densidad del grano ρs', num(r.entrada.rhoS), 'g/cm³'], ['Tipo de grano', r.entrada.grano],
    ['Profundidad inicial h', num(r.h), 'm'], ['Ancho de fondo de llegada', num(r.entrada.llegada.b), 'm'],
    ['Talud de llegada', num(r.entrada.llegada.z), 'H:1V'], ['Manning n de llegada', num(r.entrada.llegada.n, 4)],
    ['Pendiente de llegada', num(r.entrada.llegada.S, 4), 'm/m'],
  ] : [];
  return documentoHtml({ titulo, subtitulo: 'Lavado intermitente y baja velocidad', codigo, meta,
    css: `figure{text-align:center} svg{max-width:100%}`,
    avisos: r.avisos.map(a => a.replace('método ' + r.adoptado, 'método ' + METODOS_LONGITUD[r.adoptado])),
    valido: r.ok,
    resumen: r.ok ? [13, 14, 24].map(i => resultadosDesarenador(r, true)[i]) : [],
    controles: r.ok ? [control('Capacidad de la cámara b·h·L', r.capacidad, r.V, 'm³', r.volumenSuficiente, true, 3)] : [],
    adicionales: r.ok ? `${tablaTrazabilidad(r.coeficientes.map(({ nombre, valor, fuente, estado }) =>
        ({ dato: nombre, valor: typeof valor === 'number' ? num(valor, 4) : valor, fuente, estado })))}
      <h2>Validación</h2>
      <p>Referencia derivada del enunciado de Villón, cap. 6, pp. 118–119. El control usa w = 0.054 m/s
      de Arkhangelski para comprobar las longitudes y el vertedero. El libro solo imprime el enunciado.</p>
      <h2>Alcance</h2><p>Dimensionamiento hidráulico de una cámara rectangular de lavado intermitente y baja velocidad.
      Los canales de descarga y el canal directo se representan esquemáticamente.</p>` : '',
    secciones: r.ok ? `<h2>Datos de entrada</h2>${tabla(datos)}
      <h2>Método y ecuaciones</h2><div class="eq">
        <p>Camp, pp. 104–105: v = a√d en cm/s con d en mm. Caída, pp. 105–109: tabla 6.3 interpolada,
        Owens w = k√[d·(ρs − 1)] y Scotti–Foglieni w = 3.8√d + 8.3d con d en m.
        Caída adoptada: ${r.caida === 'promedio' ? 'promedio de los métodos disponibles' : 'Arkhangelski para el control'}.</p>
        <p>Cámara, pp. 109–113: b = Q/(h·v), t = h/w, V = Q·t, L simple = h·v/w.
        Turbulencia: L = h·v/(w − w′), con w′ = 0.132·v/√h (Levin–Bestelli) o v/(5.7 + 2.3h) (Eghiazaroff).
        L con K = K·h·v/w. Se redondea la longitud adoptada hacia arriba a 0.10 m.</p>
        <p>Transición, pp. 113–114: tirante normal de Manning y Lₜ = |b − T₂|/(2·tan 22.5°).
        Vertedero, pp. 114–117: Lᵥ = Q/(C·0.25³ᐟ²), α/(1 − cos α) = 180·Lᵥ/(π·b), R = 180·Lᵥ/(π·α).
        L₁ = R·sen α, L̄ = (Lᵥ + L₁)/2 según la interpretación F-6.8, Lₜₒₜ = Lₜ + L + L̄.
        α limitado a 90° según F-6.9. Con C &lt; 90 el método no sirve, donde C = 180·Lᵥ/(π·b) en la ecuación (6.13).</p>
        <p>Lavado, pp. 103 y 117–118: ΔZ = S·(Lₜₒₜ − Lₜ), H = h + ΔZ, h꜀ = H − 0.25,
        Q de lavado = Q + V/t de lavado. Se resuelve el lado l con la ecuación del orificio
        Q de lavado = 0.60·l²√[2g(H − l/2)] y se redondea hacia arriba a 0.05 m.
        La velocidad de lavado es Q de lavado/l². La altura máxima de muro es H + BL (USBR).</p>
      </div>
      ${desarrolloDesarenador(r, METODOS_LONGITUD[r.adoptado])}
      <h2>Resultados</h2>${tabla(resultadosDesarenador(r, true))}
      <figure>${seccionDesarenador(r)}<figcaption>Sección transversal al inicio de la cámara</figcaption></figure>
      ${figuraIsometrica(vista3dDesarenador(r))}` : `<h2>Errores</h2><ul>${r.errores.map(m => '<li>' + esc(m) + '</li>').join('')}</ul>`,
  });
}

module.exports = { memoriaDesarenadorHtml, resultadosDesarenador, seccionDesarenador, METODOS_LONGITUD };
