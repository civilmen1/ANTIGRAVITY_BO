const { cuentaGrupo } = require('../../../frava-canal/src/draw/controlDocumento');
const { cantidad, escenario } = require('../calc/costos');

function costos(pasos, d, r) {
  const n = d.periodo, m = d.precios.moneda;
  const v = { n, tasa: d.tasa };
  const p = cuentaGrupo(pasos, 'Descuento', v, 'FHWA-SA-98-079 p. 4');
  p('Tasa real anual', 'i = tasa/100', d.tasa / 100);
  // Solo los años que entran en alguna cuenta.
  const anios = new Set([0, n, ...r.alternativas.flatMap(a => a.flujo.map(x => x.anio)).filter(Number.isInteger)]);
  for (const k of [...anios].sort((a, b) => a - b)) p('Factor del año ' + k, 'F' + k + ' = 1/(1 + i)^' + k, (1 + v.i) ** -k);
  const serie = v.i === 0 ? 'n·F0' : '(1 − 1/(1 + i)^n)/i';
  p('Factor de la serie anual', 'S = ' + serie, r.alternativas[0].flujo[1].factor);
  r.alternativas.forEach((a, i) => {
    const datos = d.alternativas[i], xs = a.flujo.slice(2, -1);
    const t = { ...v, area: d.area, I: a.inversion, M: a.flujo[1].costo, U: a.flujo[0].usuario };
    const paso = cuentaGrupo(pasos, a.nombre, t, 'FHWA-SA-98-079 p. 4');
    if (datos.partidas) {
      const partes = datos.partidas.map((x, j) => {
        Object.assign(t, { espesor: x.espesor, precio: x.precio, q: cantidad(x, d.area) });
        if (x.espesor != null) paso(x.concepto, 'q = area·espesor/100', t.q, 'm³');
        paso(x.concepto, 'P' + j + ' = q·precio', t.q * x.precio, m);
        return 'P' + j;
      });
      if (partes.length > 1) paso('Inversión por partidas', 'I = ' + partes.join(' + '), a.inversion, m);
    }
    const ultima = xs.filter(x => x.vida != null).at(-1);
    if (ultima) {
      Object.assign(t, ultima);
      paso('Vida restante', 'L = máx(0; anio + vida − n)', Math.max(0, ultima.anio + ultima.vida - n), 'años', 'FHWA p. 13');
      paso('Residual', 'R = costo·L/vida', a.residual, m, 'FHWA p. 13');
    } else t.R = 0;
    paso('Descuento del residual', 'VR = R·F' + n, a.residual * v['F' + n], m);
    paso('Mantenimiento anual descontado', 'VM = M·S', t.M * t.S, m);
    const entidad = ['I', 'VM'], usuario = ['U'];
    xs.forEach((x, j) => {
      Object.assign(t, x);
      for (const [campo, clave, lista] of [['costo', 'C', entidad], ['usuario', 'B', usuario]]) {
        const nombre = clave + j;
        paso(x.concepto + ' · ' + campo + ' del año ' + x.anio, nombre + ' = ' + campo + '·F' + x.anio, x[campo] * x.factor, m);
        lista.push(nombre);
      }
    });
    paso('Valor presente de la entidad', 'VP = ' + entidad.join(' + ') + ' − VR', a.VP, m);
    paso('Costo anual equivalente', 'CAUE = VP/' + (d.tasa ? 'S' : 'n'), a.CAUE, m + '/año');
    paso('Valor presente del usuario', 'VU = ' + ['U·F0', ...usuario.slice(1)].join(' + '), a.VPusuario, m);
    paso('Valor presente conjunto', 'VT = VP + VU', a.VPtotal, m);
  });
  const conUsuario = r.alternativas.some(a => a.VPusuario > 0);
  for (const [lista, campo] of [[r.cambios, 'VP'], [conUsuario ? r.cambiosTotal : [], 'VPtotal']]) for (const c of lista) {
    const valores = escenario(r.alternativas, n, c.tasa)[campo];
    const grupo = 'Cruce de ' + campo + ' · ' + r.alternativas[c.de].nombre + ' y ' + r.alternativas[c.a].nombre;
    const variables = { tasa: c.tasa, n };
    const paso = cuentaGrupo(pasos, grupo, variables, 'FHWA p. 27');
    paso('Tasa de indiferencia por bisección', 'j = tasa/100', c.tasa / 100);
    for (const k of [c.de, c.a]) {
      const a = r.alternativas[k];
      const suma = a.flujo.flatMap((x, i) => {
        const monto = x.costo + (campo === 'VPtotal' ? x.usuario : 0);
        if (!monto) return [];
        const simbolo = x.anio === 'anual' ? 'M' : 'Flujo' + i;
        variables[simbolo] = monto;
        if (x.anio === 'anual') return [simbolo + (c.tasa ? '·(1 − 1/(1 + j)^n)/j' : '·n')];
        return [simbolo + '/(1 + j)^' + x.anio];
      });
      paso('Comprobación · ' + a.nombre, 'V = ' + (suma.join(' + ') || '0/(1 + j)^0'), valores[k], m);
    }
  }
}
module.exports = { costos };
