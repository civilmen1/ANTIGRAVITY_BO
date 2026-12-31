// Intl redondea el decimal original (incluido 1.005) y nunca usa exponentes.
const formato = opciones => new Intl.NumberFormat('en-US', { useGrouping: false, ...opciones });
const fijos = [0, 1, 2].map(d => formato({ minimumFractionDigits: d, maximumFractionDigits: d }));
const pequeno = formato({ minimumSignificantDigits: 2, maximumSignificantDigits: 2 });
const dato = formato({ maximumSignificantDigits: 21 });

function num(x, decimales = 2, limite) {
  const valor = Number(x);
  if (x == null || !Number.isFinite(valor)) return '—';
  if (decimales === 'dato') return dato.format(valor);
  const d = decimales === 'significativos' ? 2 : Math.min(2, decimales);
  const magnitud = Math.abs(valor);
  const esPequeno = magnitud > 0 && magnitud < 0.1;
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

module.exports = { num, divisiones };
