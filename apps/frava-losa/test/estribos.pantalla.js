// Con la exportación web servida en /losa/, ejecutar node test/estribos.pantalla.js http://localhost:8080
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../../web')] }));

for (const width of [360, 1366]) test('Estribos y ábaco en pantalla de ' + width + ' px', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const p = await browser.newPage({ viewport: { width, height: 820 } });
  const errores = [];
  p.on('pageerror', err => errores.push(err.message));
  await p.goto(new URL('/losa/', process.argv[2]).href);
  const texto = s => p.getByText(s, { exact: true }).first();
  const campo = s => p.getByLabel(s, { exact: true });
  await texto('La Paz').click();
  await p.locator('[role=button][aria-label^="Losa sin vigas: armado"]').first().click();
  await texto('Con estribos').waitFor();
  const paso = campo('Separación entre filas');
  assert.equal(await paso.count(), 0);
  await texto('Con estribos').click();
  assert.equal(await paso.inputValue(), '8');
  await campo('Espesor h').fill('210');
  await campo('Carga viva').fill('4');
  await texto('Ø10 c/8 cm · 4 ramas · 6 filas').waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
  for (const signo of ['.', ',']) {
    await paso.fill('7' + signo);
    assert.equal(await paso.inputValue(), '7' + signo);
    await paso.press('End');
    await paso.press('5');
    assert.equal(await paso.inputValue(), '7' + signo + '5');
    await p.getByText(/Ø10 c\/7.5 cm · 4 ramas/).first().waitFor();
  }
  await paso.fill('');
  const error = p.getByText(/Indique separación entre filas/).first();
  await error.waitFor();
  await texto('Con ábaco').click();
  await campo('Proyección bajo la losa').waitFor();
  await p.getByText(/Veredicto global/).first().waitFor();
  assert.equal(await texto('Con estribos').count(), 0);
  assert.equal(await error.count(), 0);
  assert.deepEqual(errores, []);
});
