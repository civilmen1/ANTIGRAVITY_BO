// Búsqueda local sobre la malla de dimensiones comerciales.
const numero = (valor) => String(valor ?? '').trim() ? Number(String(valor).replace(',', '.')) : NaN;

function preparar(variable, antes) {
  const origen = numero(antes);
  if (variable.opciones) {
    const indice = variable.opciones.indexOf(antes);
    const distancia = (opcion, i) => Number.isFinite(origen) && Number.isFinite(numero(opcion))
      ? Math.abs(numero(opcion) - origen) : Math.abs(i - indice);
    const opciones = variable.opciones.map((valor, i) => ({ valor, distancia: distancia(valor, i) }))
      .sort((a, b) => a.distancia - b.distancia).map(({ valor }) => valor);
    return { ...variable, antes, opciones };
  }
  const { min, max, paso } = variable;
  const [mantisa, exponente = '0'] = String(paso).split('e');
  const decimales = Math.max(0, (mantisa.split('.')[1]?.length ?? 0) - Number(exponente));
  const inferior = Math.ceil(min / paso - 1e-9);
  const superior = Math.floor(max / paso + 1e-9);
  const escala = Math.max(Number.isFinite(origen) ? Math.abs(origen) : 0, 10 * paso);
  const indice = (valor) => Number.isFinite(valor)
    ? Math.max(inferior, Math.min(superior, Math.round(valor / paso))) : inferior;
  const texto = (i) => (i * paso).toFixed(decimales);
  return { ...variable, antes, origen, escala, inferior, superior, indice, texto };
}

function costoCambio(variable, valor) {
  if (valor === variable.antes) return 0;
  if (variable.opciones) return 5;
  if (!Number.isFinite(variable.origen)) return 1;
  return ((numero(valor) - variable.origen) / variable.escala) ** 2;
}

function optimizarDiseno({ datos, calcular, variables, maxEvaluaciones = 600 }) {
  const dimensiones = variables.map((variable) => preparar(variable, datos[variable.campo]));
  const esInformativo = (aviso) => dimensiones.some((v) => v.avisoInformativo?.(aviso));
  const evaluados = new Map();
  let comunes;

  function evaluar(candidato) {
    for (const { campo, antes, visible } of dimensiones) {
      const valor = candidato[campo];
      if (valor !== antes && (visible?.(candidato) === false || numero(valor) === numero(antes))) {
        candidato = { ...candidato, [campo]: antes };
      }
    }
    const clave = JSON.stringify(dimensiones.map(({ campo }) => candidato[campo]));
    if (evaluados.has(clave)) return evaluados.get(clave);
    if (evaluados.size >= maxEvaluaciones && evaluados.size > 0) return null;
    const calculo = calcular(candidato);
    const errores = calculo.errores ?? [];
    const avisos = calculo.avisos ?? [];
    const conteoErrores = errores.length || (calculo.ok === false ? 1 : 0);
    // Los avisos comunes a todas las evaluaciones añaden una constante al costo.
    const costo = 1000 * conteoErrores + 10 * avisos.filter((aviso) => !esInformativo(aviso)).length
      + dimensiones.reduce((suma, variable) => suma + costoCambio(variable, candidato[variable.campo]), 0);
    const resultado = { datos: candidato, costo, conteoErrores, mensajes: { errores, avisos } };
    evaluados.set(clave, resultado);
    const presentes = new Set(avisos);
    comunes = comunes ? new Set([...comunes].filter((aviso) => presentes.has(aviso))) : presentes;
    return resultado;
  }

  const inicio = evaluar(datos);
  let mejor = inicio;
  if (inicio.conteoErrores || inicio.mensajes.avisos.length) {
    const redondeado = { ...datos };
    for (const v of dimensiones) {
      if (!v.opciones && Number.isFinite(v.origen)) redondeado[v.campo] = v.texto(v.indice(v.origen));
    }
    let actual = evaluar(redondeado) ?? inicio;
    if (actual.costo < mejor.costo) mejor = actual;
    // Si el redondeo empeora el punto de partida, se conserva el estado original.
    if (actual.costo > inicio.costo) actual = inicio;
    for (const salto of [16, 8, 4, 2, 1]) {
      let anterior;
      do {
        anterior = actual;
        for (const v of dimensiones) {
          const i = v.opciones ? 0 : v.indice(numero(actual.datos[v.campo]));
          const opciones = v.opciones ?? [
            v.texto(i), v.texto(Math.min(v.superior, i + salto)), v.texto(Math.max(v.inferior, i - salto)),
          ];
          // Un valor original fuera de la malla puede conservarse si ya estaba dentro del rango.
          const puedeConservar = v.origen >= v.min && v.origen <= v.max;
          const valores = new Set(puedeConservar ? [...opciones, v.antes] : opciones);
          const base = actual.datos;
          for (const valor of valores) {
            const prueba = evaluar({ ...base, [v.campo]: valor });
            if (prueba && prueba.costo < actual.costo) actual = prueba;
          }
          if (actual.costo < mejor.costo) mejor = actual;
          if (evaluados.size >= maxEvaluaciones) break;
        }
      } while (actual !== anterior && evaluados.size < maxEvaluaciones);
      if (evaluados.size >= maxEvaluaciones) break;
    }
  }

  const cambios = dimensiones
    .filter(({ campo }) => mejor.datos[campo] !== datos[campo])
    .map(({ campo }) => ({ campo, antes: datos[campo], despues: mejor.datos[campo] }));
  return {
    datos: mejor.datos, cambios, antes: inicio.mensajes, despues: mejor.mensajes,
    informativos: mejor.mensajes.avisos.filter((aviso) => comunes.has(aviso) || esInformativo(aviso)),
    evaluaciones: evaluados.size, mejoro: mejor !== inicio,
  };
}

module.exports = { optimizarDiseno };
