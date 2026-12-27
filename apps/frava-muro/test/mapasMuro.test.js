const test = require('node:test');
const assert = require('node:assert/strict');
const { casos, calcular, memorias } = require('../tools/memorias_muro');
const { inicial } = require('../src/ui/datos');
const { detalleDovelas, calcularCirculo } = require('../src/calc/talud');
const { mapasMuro } = require('../src/draw/mapasMuro');
const { vistaMuro } = require('../src/draw/planosMuro');

const diseno = m => m.valores[m.ys.indexOf(m.punto.y)][m.xs.indexOf(m.punto.x)];

test('Cada obra permite abrir una sola malla y girar su modelo sin modificar las entradas', () => {
  for (const tipo of Object.keys(inicial)) {
    const c = calcular(tipo, inicial[tipo]);
    const antes = JSON.stringify(c);
    assert.deepEqual(mapasMuro(tipo, { ok: false }), []);
    const mapas = mapasMuro(tipo, c);
    assert.equal(mapas.length, 2);
    for (const m of mapas) {
      assert.ok(Number.isFinite(diseno(m)));
      assert.deepEqual(mapasMuro(tipo, c, m.id), [m]);
      for (const eje of [m.xs, m.ys]) {
        assert.ok(eje.length >= 9 && eje.length <= 21);
        assert.ok(eje.slice(1).every((v, i) => v > eje[i]));
      }
    }
    assert.notEqual(vistaMuro(tipo, c, '3d'), vistaMuro(tipo, c, '3d', { giro: 45, elevacion: 20 }));
    assert.equal(!vistaMuro(tipo, c, 'planta'), tipo === 'talud');
    const perfil = vistaMuro(tipo, c, 'perfil');
    assert.doesNotMatch(perfil, /undefined|NaN/);
    if (c.resultado.estatico) assert.match(perfil, /Ea<.*σ · .* kPa/);
    assert.equal(JSON.stringify(c), antes);
  }
});

test('El uso y la presión de contacto reflejan tanto el cumplimiento como el exceso de presión', () => {
  for (const qadm of [196, 1]) {
    const c = calcular('voladizo', { ...inicial.voladizo, qadm });
    const [uso, fs] = mapasMuro('voladizo', c);
    assert.equal(diseno(uso) <= 1, qadm === 196);
    assert.equal(diseno(fs), c.resultado.estatico.FSd);
    const html = memorias.voladizo(c.entrada, c.resultado);
    assert.match(html, /Verificaciones<\/h2>[\s\S]*Esquema de diseño[\s\S]*Gráficas de diseño[\s\S]*Observaciones<\/h2>/);
    assert.ok(html.includes('qadm · máx. ' + qadm.toFixed(1)));
    assert.ok(html.includes('Incremento sísmico · máx. ' + c.resultado.dEae.toFixed(2)));
    for (const e of [c.resultado.estatico, c.resultado.sismo]) {
      assert.ok(html.includes('Contacto · máx. ' + e.sigmaMax.toFixed(1)));
    }
  }
});

test('La pantalla conserva sus demandas aunque no se pueda colocar acero', () => {
  for (const ejemplo of ['armado-base', 'armado-pantalla-delgada']) {
    const c = calcular('armado', casos[ejemplo]), p = c.resultado.pantalla;
    const [acero, corte] = mapasMuro('armado', c);
    assert.equal(diseno(acero), p.As);
    assert.equal(corte.limite.valor, 1);
    const html = memorias.armado(c.entrada, c.resultado);
    for (const k of ['Mu', 'Vu', 'φVc']) assert.ok(html.includes(k + ' · máx. ' + p[k === 'φVc' ? 'phiVc' : k].toFixed(1)));
    assert.equal(html.includes('φMn · máx.'), !!p.AsProvisto);
    assert.doesNotMatch(html, /NaN|undefined/);
  }
});

test('Bishop incluye el radio refinado, el círculo indicado y las fuerzas de las dovelas', () => {
  const c = calcular('talud', inicial.talud), r = c.resultado;
  const [centros, resistencia] = mapasMuro('talud', c);
  assert.equal(diseno(centros), r.FS);
  assert.equal(diseno(resistencia), r.FS);
  assert.equal(centros.igual, true);
  assert.ok(centros.valores[0].every(v => v === null));
  const entrada = { ...c.entrada, xc: r.xc, yc: r.yc, R: r.R };
  const circulo = { entrada, ...calcularCirculo(entrada) };
  assert.equal(vistaMuro('circulo', circulo, 'planta'), '');
  assert.match(vistaMuro('circulo', circulo, 'perfil'), /R = /);
  assert.equal(diseno(mapasMuro('circulo', circulo)[0]), r.FS);
  const html = memorias.talud(c.entrada, r);
  const { dovelas } = detalleDovelas(c.entrada, r);
  assert.ok(html.includes('Motora · máx. ' + Math.max(...dovelas.map(f => f.motor)).toFixed(1)));
});
