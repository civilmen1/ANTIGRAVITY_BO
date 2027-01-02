// Intl redondea el decimal original (incluido 1.005) y nunca usa exponentes.
const formato = opciones => new Intl.NumberFormat('en-US', { useGrouping: false, ...opciones });
const fijos = [0, 1, 2].map(d => formato({ minimumFractionDigits: d, maximumFractionDigits: d }));
const pequeno = formato({ minimumSignificantDigits: 2, maximumSignificantDigits: 2 });
const dato = formato({ maximumSignificantDigits: 21 });

// Por debajo queda el residuo de la aritmética: un equilibrio que cierra en 3e-14 es cero.
const RUIDO = 1e-9;

function num(x, decimales = 2, limite) {
  const valor = Number(x);
  if (x == null || !Number.isFinite(valor)) return '—';
  // Un dato escrito es entero o no pasa de seis cifras significativas; con más, viene de una conversión.
  if (decimales === 'dato' && (Number.isInteger(valor) || dato.format(Math.abs(valor)).replace('.', '').replace(/^0+/, '').length <= 6)) return dato.format(valor);
  const d = ['dato', 'significativos'].includes(decimales) ? 2 : Math.min(2, decimales);
  const magnitud = Math.abs(valor);
  const esPequeno = magnitud >= RUIDO && magnitud < 0.1;
  const texto = (esPequeno ? pequeno : fijos[d]).format(valor || 0);
  // Solo se pasa el límite cuando el motor ya determinó el incumplimiento.
  if (Number.isFinite(limite) && valor !== limite && Number(texto) === Number(num(limite, d))) {
    // En el salto 0.099… → 0.10 el paso hacia abajo sigue siendo 0.001.
    const paso = esPequeno ? 10 ** (Math.floor(Math.log10(magnitud)) - 1) : 10 ** -d;
    return num(Number(texto) + Math.sign(valor - limite) * paso, d);
  }
  return Number(texto) === 0 ? fijos[d].format(0) : texto;
}

// Reducir las divisiones antes de dibujar los ejes, sin cambiar la escala.
function divisiones(min, max, decimales, cantidad = 4) {
  for (let n = cantidad; n > 0; n--) {
    const marcas = Array.from({ length: n + 1 }, (_, i) => min + (max - min) * i / n);
    if (new Set(marcas.map(x => num(x, decimales))).size === marcas.length) return marcas;
  }
  return [min];
}

const centimetros = formato({ maximumFractionDigits: 2 });
const centimetrosPlano = formato({ maximumFractionDigits: 1 });
function enCm(mm, decimales = 2) {
  const formatoCm = decimales === 1 ? centimetrosPlano : centimetros;
  return mm != null && Number.isFinite(Number(mm)) ? formatoCm.format(mm / 10) : '—';
}

// El formulario conserva el texto mientras se edita. El diseño conserva la unidad de origen (mm salvo indicación expresa).
function camposEnCm(datos, campos, alGuardar = false, unidad = 'mm') {
  const salida = { ...datos };
  for (const [clave, valor] of Object.entries(datos)) {
    if (campos[clave]?.[1] !== 'cm') continue;
    const texto = String(valor ?? '').trim().replace(',', '.');
    if (!texto) salida[clave] = '';
    else if (unidad === 'm') salida[clave] = alGuardar ? Number(texto) / 100 : dato.format(Number(texto) * 100);
    else salida[clave] = alGuardar ? Number(texto) * 10 : dato.format(Number(texto) / 10);
  }
  return salida;
}

module.exports = { num, divisiones, enCm, camposEnCm };
