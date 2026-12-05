function revisionInicial(fecha) {
  return { revision: 0, revisiones: [{ rev: 0, fecha, motivo: 'Emisión inicial' }] };
}

function recortarMotivo(motivo) {
  return typeof motivo === 'string' ? motivo.trim().slice(0, 120) : '';
}

function nuevaRevision(estado, motivo, fecha) {
  const texto = recortarMotivo(motivo);
  if (!texto) return { error: 'Escribe el motivo de la revisión' };

  const revision = estado.revision + 1;
  return { revision, revisiones: [...estado.revisiones, { rev: revision, fecha, motivo: texto }] };
}

function normalizarEstado(guardado, fecha) {
  if (!Array.isArray(guardado?.revisiones)) return revisionInicial(fecha);

  const porNumero = new Map();
  for (const entrada of guardado.revisiones) {
    if (!Number.isSafeInteger(entrada?.rev) || entrada.rev < 0) continue;
    const motivo = recortarMotivo(entrada.motivo);
    if (!motivo) continue;
    porNumero.set(entrada.rev, {
      rev: entrada.rev,
      fecha: typeof entrada.fecha === 'string' && entrada.fecha.trim() ? entrada.fecha : fecha,
      motivo,
    });
  }

  const revisiones = [...porNumero.values()].sort((a, b) => a.rev - b.rev);
  if (!revisiones.length) return revisionInicial(fecha);
  return { revision: revisiones[revisiones.length - 1].rev, revisiones };
}

module.exports = { revisionInicial, nuevaRevision, normalizarEstado };
