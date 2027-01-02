const { calcularPoblacion, rangoDotacionPara } = require('../calc/poblacion');

const CAMPOS_CENSOS = ['P1', 'P2', 't1'];
const CAMPOS = ['Po', 'anioBase', 't', 'i', 'Do', 'd', 'k1', 'k2', 'densidad', 'duracionIncendio'];

function valoresNumericos(datos, campos) {
  return Object.fromEntries(campos.map((campo) => {
    const texto = String(datos[campo] ?? '').trim();
    return [campo, texto === '' ? undefined : Number(texto.replace(',', '.'))];
  }));
}

function dotacionInicial(zona, Po) {
  const rango = rangoDotacionPara(zona, Po);
  return rango ? (rango[0] + rango[1]) / 2 : undefined;
}

function calcularFormulario(datos) {
  const entrada = valoresNumericos(datos, CAMPOS);
  return calcularPoblacion({
    ...entrada,
    Do: entrada.Do ?? dotacionInicial(datos.zona, entrada.Po),
    zona: datos.zona,
    metodo: datos.metodo,
    incendio: datos.incendio,
    censos: valoresNumericos(datos, CAMPOS_CENSOS),
  });
}

module.exports = { CAMPOS_CENSOS, valoresNumericos, dotacionInicial, calcularFormulario };
