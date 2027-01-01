const fs = require('node:fs');
const { calcularMezcla } = require('../src/calc/mezcla');
const { calcularAsfalto } = require('../src/calc/asfalto');
const { calcularCostos, alternativaHormigon, alternativaAsfalto } = require('../src/ui/datosCostos');

function resolver(tipo, datos) {
  if (tipo === 'costos') return calcularCostos(datos);
  if (tipo !== 'costos-diseno' || !['hormigon', 'asfalto'].includes(datos?.tipo))
    return { ok: false, errores: ['Tipo de caso desconocido.'], resultado: null };
  const asfalto = datos.tipo === 'asfalto';
  const caso = (asfalto ? calcularAsfalto : calcularMezcla)(datos.datos);
  if (!caso.ok) return caso;
  const resultado = (asfalto ? alternativaAsfalto : alternativaHormigon)(datos.datos, caso.resultado);
  return { ok: !!resultado, errores: resultado ? [] : ['No hay dosificación para comparar.'], resultado };
}

const [, , entrada, salida] = process.argv;
const casos = JSON.parse(fs.readFileSync(entrada, 'utf8'));
fs.writeFileSync(salida, JSON.stringify(casos.map(({ id, tipo, datos }) => {
  const { ok, errores, resultado } = resolver(tipo, datos);
  return { id, ok, errores, resultado };
})));
