function redEpanetInp(r, meta = {}) {
  const usados = new Set();
  const cambios = [];
  function sanear(id) {
    const limpio = id.replace(/[^a-zA-Z0-9_.-]/g, '_') || 'ID';
    let resultado = limpio.slice(0, 31);
    for (let i = 2; usados.has(resultado.toUpperCase()); i++) {
      const sufijo = '_' + i;
      resultado = limpio.slice(0, 31 - sufijo.length) + sufijo;
    }
    usados.add(resultado.toUpperCase());
    if (resultado !== id) cambios.push(`; ID ${JSON.stringify(id)} → ${resultado}`);
    return resultado;
  }
  const nudos = new Map(r.nudos.map((n) => [n.id, sanear(n.id)]));
  const tubos = r.tramos.map((t) => [sanear(t.id), nudos.get(t.a), nudos.get(t.b), t.L, t.D * 1000, t.C, 0, 'Open'].join(' '));
  return [
    '[TITLE]', 'FRAVA Agua · ' + String(meta.proyecto || 'Red de distribución').replace(/[\r\n;]+/g, ' '), ...cambios, '',
    '[JUNCTIONS]', ...r.nudos.filter((n) => !n.reservorio).map((n) => `${nudos.get(n.id)} ${n.cota} ${n.demanda}`), '',
    '[RESERVOIRS]', ...r.nudos.filter((n) => n.reservorio).map((n) => `${nudos.get(n.id)} ${n.cota}`), '',
    '[PIPES]', ...tubos, '',
    '[OPTIONS]', 'Units LPS', 'Headloss H-W', 'Trials 200', 'Accuracy 0.001', 'Demand Model DDA', '',
    '[COORDINATES]', ...r.nudos.map((n) => `${nudos.get(n.id)} ${n.x} ${n.y}`), '', '[END]', '',
  ].join('\n');
}

module.exports = { redEpanetInp };
