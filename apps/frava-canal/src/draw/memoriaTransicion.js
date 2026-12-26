const { desarrolloTransicion } = require('./desarrolloTransicion');
const {
  esc, num, fila, documentoHtml, codigoDocumento, tablaTrazabilidad,
} = require('./controlDocumento');
const { figuraIsometrica, vista3dTransicion } = require('./vista3d');

const COLUMNAS_SECCIONES = [
  ['i', 'i'], ['x', 'x (m)'], ['b', 'b (m)'], ['Z', 'Z'], ['dh_i', 'Δh (m)'],
  ['y', 'y (m)'], ['A', 'A (m²)'], ['V', 'V (m/s)'], ['E', 'E (m)'], ['Fr', 'Fr'],
  ['BL', 'BL (m)'], ['altura', 'H muro (m)'],
];

function memoriaTransicionHtml(r, meta = {}) {
  const titulo = 'Memoria de transición entre canales';
  const codigo = meta.codigo || codigoDocumento('TRA', r.entrada ?? {});
  const subtitulo = r.tipo === 'contraccion' ? 'Contracción' : 'Expansión';
  const mensajes = (r.ok ? r.avisos : r.errores).map((mensaje) => `<li>${esc(mensaje)}</li>`).join('');
  let adicionales = '';
  let contenido = `<h2>Errores</h2><ul>${mensajes}</ul>`;
  if (r.ok) {
    const { Q, bf, nf, Sf, bc, Zc, S, n, dh, K, canalTierra } = r.entrada;
    const datos = [
      ['Caudal Q', Q, 'm³/s'], ['Solera rectangular bf', bf, 'm'], ['Manning rectangular nf', nf],
      ['Pendiente rectangular Sf', Sf, 'm/m'], ['Solera trapezoidal bc', bc, 'm'], ['Talud Zc', Zc],
      ['Pendiente trapezoidal S', S, 'm/m'], ['Manning trapezoidal n', n], ['Desnivel f a c', dh, 'm'], ['K', K],
    ].filter(([, valor]) => valor != null);
    const resultados = [
      ['Tirante trapezoidal yc', r.yc, 'm'], ['Espejo trapezoidal Tc', r.Tc, 'm'],
      ['Recta (22.5°)', r.recta.L, 'm'], ['Recta (12.5°)', r.recta.LHinds, 'm'],
      ['Alabeada antes del redondeo', r.alabeada.LsinRedondear, 'm'], ['Alabeada L', r.alabeada.L, 'm'],
      ['Espejo rectangular Tf', r.Tf, 'm'], ['Tirante rectangular yf', r.yf, 'm'], ['Velocidad rectangular Vf', r.Vf, 'm/s'],
      ['Altura de muro máxima', r.muros[0].altura, 'm'], ['Progresiva del muro máximo', r.muros[0].x, 'm'],
    ];
    const tabla = (filas) => filas.map(([nombre, valor, unidad]) => fila(nombre, unidad === 'm' ? num(valor) : Number(valor.toFixed(4)), unidad)).join('');
    const trazabilidad = r.coeficientes.map(({ nombre, valor, fuente, estado }) => ({
      dato: nombre, valor: typeof valor === 'number' ? Number(valor.toFixed(4)) : valor, fuente, estado,
    }));
    contenido = `
      <h2>Datos de entrada</h2><table>${tabla(datos)}
      ${fila('Canal trapezoidal', canalTierra ? 'En tierra' : 'Revestido')}
      ${fila('Origen de yc', r.entrada.yc == null ? 'Manning' : 'Tirante ingresado')}</table>
      <h2>Método y ecuaciones</h2>
      <div class="eq">Recta: |Tc − Tf| / (2 tan α), con Tf = bf y Tc = bc + 2 Zc yc.<br>
      Alabeada: L = floor(4.7(bc − bf)/2 + 1.65 Zc yc) + 1. N = L si L &gt; 5 m y 2L en los demás casos.<br>
      t = x/L. b = bf + (bc − bf)t[1 − (1 − t)^nb]. nb = 0.8 − 0.26√Zc.
      Z = Zc[1 − √(1 − t)]. Δhᵢ = Δh t.<br>
      A = (b + Zy)y, T = b + 2Zy, V = Q/A, E = y + V²/(2g), Fr = V/√(gA/T).<br>
      C₁ = ${r.tipo === 'expansion' ? '(1 − K)' : '(1 + K)'}Q²/(2g).
      C = yc + C₁/Ac² − Δh para yf. En cada tramo C = y anterior + C₁/A anterior² + caída del fondo en el sentido del flujo.<br>
      F(y) = y + C₁/A² − C. D = 1 − 2 C₁T/A³. Se resuelve la rama subcrítica por Newton, con bisección de respaldo.<br>
      H muro = y + BL. El bordo libre se interpola entre los valores de los extremos.</div>
      ${desarrolloTransicion(r)}
      <h2>Resultados</h2><table>${tabla(resultados)}${fila('Número de tramos', r.alabeada.N)}</table>
      <table class="secciones"><caption>Secciones en el sentido del flujo. x se mide desde el extremo rectangular.</caption>
      <thead><tr>${COLUMNAS_SECCIONES.map(([, rotulo]) => `<th>${rotulo}</th>`).join('')}</tr></thead>
      <tbody>${r.secciones.map((s) => `<tr>${COLUMNAS_SECCIONES.map(([clave]) =>
        `<td class="n">${num(s[clave], clave === 'i' ? 0 : 3)}</td>`).join('')}</tr>`).join('')}</tbody></table>
      ${figuraIsometrica(vista3dTransicion(r))}`;
    adicionales = `${tablaTrazabilidad(trazabilidad)}
      <h2>Validación</h2>
      <p>Ejemplo de la p. 28 comparado con una referencia derivada mediante el Programa 1.1.</p>`;
  }
  return documentoHtml({ titulo, subtitulo: r.ok ? subtitulo : '', codigo, meta,
    css: `.secciones{font-size:8pt}.secciones td,.secciones th{padding:2px}
    caption{text-align:left;font-weight:700}figure{text-align:center}figure svg{max-width:100%}`,
    avisos: r.avisos,
    valido: r.ok,
    resumen: r.ok ? [['Longitud alabeada', num(r.alabeada.L), 'm'], ['Altura de muro', num(r.muros[0].altura), 'm']] : [],
    controles: r.ok ? r.secciones.map(s => ['Froude · sección ' + s.i, num(s.Fr), '< 1', s.Fr < 1 ? 'Cumple' : 'Aviso']) : [],
    adicionales,
    secciones: contenido,
  });
}

module.exports = { memoriaTransicionHtml, COLUMNAS_SECCIONES };
