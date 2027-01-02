// Contrato de lib.blood. Los resultados se copian antes de liberar el búfer.
const camposSalida = 36 + 10 * 12;
const bytesSalida = camposSalida * Float64Array.BYTES_PER_ELEMENT;
const opcional = valor => valor === -1 ? null : valor;

function franja(datos, indice) {
  const inicio = 36 + indice * 12;
  const [M, d, requerida, area, panel, adicional, calculada, paso, provista, et, phiMn, ok] =
    datos.subarray(inicio, inicio + 12);
  if (M === -1) return null;
  const base = { M, d, AsReq: opcional(requerida), As: opcional(area) };
  if (indice >= 8) {
    base.AsPanel = opcional(panel);
    base.AsAdicional = opcional(adicional);
  } else if (paso === -1) {
    return { ...base, s: null, cumple: false };
  }
  return { ...base, sCalculo: opcional(calculada), s: opcional(paso), AsProvisto: opcional(provista),
    et: provista === -1 ? null : et, phiMn: provista === -1 ? null : phiMn, cumple: Boolean(ok) };
}

function resultado(datos) {
  const [m, pesoPropio, qDu, qLu, qu, ca, cb, CaPosD, CbPosD, CaPosL, CbPosL, qa, qb,
    na, nb, MaPos, MbPos, ad, bd, dA, dB, AsMin, sMax, Vua, Vub, phiVca, phiVcb,
    cortanteOk, cargaVigaCorta, hMinimo, espesorOk, ok, mascara, lado, M, esquinasOk] = datos;
  const coeficientes = { CaNeg: opcional(ca), CbNeg: opcional(cb), CaPosD, CbPosD, CaPosL, CbPosL, qa, qb };
  const momentos = { MaNeg: opcional(na), MbNeg: opcional(nb), MaPos, MbPos,
    MaNegDiscontinuo: opcional(ad), MbNegDiscontinuo: opcional(bd) };
  const armado = {
    aNeg: franja(datos, 0), aPos: franja(datos, 1), aNegDiscontinuo: franja(datos, 2),
    bNeg: franja(datos, 3), bPos: franja(datos, 4), bNegDiscontinuo: franja(datos, 5),
  };
  const esquinas = mascara ? {
    cuales: ['NE', 'SE', 'SO', 'NO'].filter((_, i) => mascara & (1 << i)), lado, M,
    superiorA: franja(datos, 6), superiorB: franja(datos, 7),
    inferiorA: franja(datos, 8), inferiorB: franja(datos, 9), cumple: Boolean(esquinasOk),
  } : null;
  const cortante = { Vua, Vub, phiVca, phiVcb, cumple: Boolean(cortanteOk) };
  return { m, pesoPropio, qDu, qLu, qu, coeficientes, momentos, dA, dB, AsMin, sMax, armado, esquinas,
    cortante, cargaVigaLarga: Vua, cargaVigaCorta, hMinimo, cumpleEspesor: Boolean(espesorOk), cumple: Boolean(ok) };
}

async function cargarPanel(bytes) {
  const { instance } = await WebAssembly.instantiate(bytes);
  const wasm = instance.exports;
  wasm.__wasm_call_ctors?.();
  return ({ la, lb, caso, h, fc = 21, fy = 420, recubrimiento = 20, diametro = 10,
    cargaMuerta = 0, cargaViva, pesoHormigon = 24, factorMuerta = 1.2, factorViva = 1.6 }) => {
    const ptr = wasm.blood_alloc(bytesSalida, 16) >>> 0;
    if (!ptr) throw new Error('Sin memoria para el panel');
    try {
      wasm.verificarPanel(ptr, camposSalida, la, lb, caso, h, fc, fy, recubrimiento, diametro,
        cargaMuerta, cargaViva, pesoHormigon, factorMuerta, factorViva);
      return resultado(new Float64Array(wasm.memory.buffer, ptr, camposSalida));
    } finally {
      wasm.blood_free(ptr, bytesSalida);
    }
  };
}

if (typeof module !== "undefined") module.exports = { cargarPanel };
