#!/usr/bin/env node
// Validador independiente del rediseño de la portada (tarea 142). Lo escribe Claude; Antigravity no lo modifica.
// Complementa a validar_portada.js: buscador, filtros, modo claro y oscuro, contraste y funcionamiento sin JavaScript.
// Uso, desde web/: node validar_rediseno.js [carpeta de la portada]
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const INICIO = path.resolve(process.argv[2] || path.join(__dirname, 'inicio'));
const APPS = ['agua', 'canal', 'vial', 'pavimento', 'muro', 'zapata', 'columna', 'viga', 'losa', 'mezclas'];
const GRUPOS = {
  'Agua y saneamiento': ['agua', 'canal'], 'Vías': ['vial', 'pavimento'],
  'Suelos y cimentaciones': ['muro', 'zapata'], 'Estructuras y materiales': ['columna', 'viga', 'losa', 'mezclas'],
};
const BUSQUEDAS = { pilotes: ['zapata'], MEZCLAS: ['mezclas'], dosificacion: ['mezclas'], 'vigueta pretensada': ['losa'] };
const TIPOS = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const fallas = [];
const falla = (m) => { fallas.push(m); console.log('FALLA', m); };
const iguales = (a, b) => [...a].sort().join() === [...b].sort().join();

const servidor = http.createServer((req, res) => {
  const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const archivo = path.join(INICIO, ruta === '/' ? 'index.html' : ruta);
  if (!archivo.startsWith(INICIO) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(archivo)] || 'application/octet-stream' });
  return res.end(fs.readFileSync(archivo));
});

const visibles = (pagina) => pagina.evaluate((apps) => apps.filter((a) => {
  const e = document.querySelector(`a[href="${a}/"]`);
  return e && e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
}), APPS);

// Contraste de cada texto con su fondo de color. Los textos sobre una imagen o un degradado no se miden aquí: se revisan a la vista.
const contrastes = (pagina) => pagina.evaluate(() => {
  const lienzo = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { lienzo.clearRect(0, 0, 1, 1); lienzo.fillStyle = c; lienzo.fillRect(0, 0, 1, 1); const d = lienzo.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const sobre = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3]));
  const luz = (c) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const malos = [];
  for (const e of document.querySelectorAll('body *')) {
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || !e.checkVisibility()) continue;
    const capas = [];
    let imagen = false;
    for (let p = e; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.backgroundImage !== 'none') { imagen = true; break; }
      const c = rgba(s.backgroundColor);
      if (c[3] > 0) capas.push(c);
      if (c[3] >= 1) break;
    }
    if (imagen) continue;
    const fondo = capas.reverse().reduce((b, c) => sobre(c, b), [255, 255, 255]);
    const s = getComputedStyle(e);
    const texto = sobre(rgba(s.color), fondo);
    const [a, b] = [luz(texto), luz(fondo)].sort((x, y) => y - x);
    const px = parseFloat(s.fontSize);
    const minimo = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
    const razon = (a + 0.05) / (b + 0.05);
    if (razon < minimo - 0.01) malos.push(`«${e.textContent.trim().slice(0, 40)}» ${razon.toFixed(1)}:1`);
  }
  return malos;
});

(async () => {
  await new Promise((r) => servidor.listen(0, r));
  const base = `http://127.0.0.1:${servidor.address().port}/`;
  const navegador = await chromium.launch();
  const capturas = path.join(__dirname, 'capturas');
  fs.mkdirSync(capturas, { recursive: true });

  for (const esquema of ['light', 'dark']) {
    for (const ancho of [360, 1366]) {
      const en = `(${esquema}, ${ancho} px)`;
      const contexto = await navegador.newContext({ viewport: { width: ancho, height: 900 }, colorScheme: esquema, reducedMotion: 'reduce' });
      const p = await contexto.newPage();
      p.on('pageerror', (e) => falla(`${en} error de JavaScript: ${e.message}`));
      await p.goto(base, { waitUntil: 'networkidle' });
      // El tema se mide por lo que se ve: el brillo del fondo de la página.
      const tema = () => p.evaluate(() => {
        const c = [document.body, document.documentElement].map((e) => getComputedStyle(e).backgroundColor).find((x) => !/, 0\)$|transparent/.test(x)) || 'rgb(255, 255, 255)';
        const [r, g, b] = c.match(/[\d.]+/g).map(Number);
        return 0.299 * r + 0.587 * g + 0.114 * b < 128 ? 'dark' : 'light';
      });
      if (await tema() !== esquema) falla(`${en} sin elección previa, el tema debe seguir al sistema (es «${await tema()}»)`);
      if (!iguales(await visibles(p), APPS)) falla(`${en} al abrir deben verse las diez apps`);
      for (const m of await contrastes(p)) falla(`${en} contraste bajo: ${m}`);
      await p.screenshot({ path: path.join(capturas, `rediseno-${esquema}-${ancho}.png`), fullPage: true });

      const buscador = p.locator('input[type="search"]');
      if (await buscador.count() !== 1) { falla(`${en} debe haber un solo <input type="search">`); await contexto.close(); continue; }
      if (!await buscador.evaluate((e) => Boolean((e.labels && e.labels.length) || e.getAttribute('aria-label')))) falla(`${en} el buscador no tiene etiqueta`);
      for (const [texto, esperadas] of Object.entries(BUSQUEDAS)) {
        await buscador.fill(texto);
        await p.waitForTimeout(350);
        const v = await visibles(p);
        if (!iguales(v, esperadas)) falla(`${en} buscar «${texto}» muestra ${v.join(', ') || 'nada'}; debe mostrar ${esperadas.join(', ')}`);
      }
      await buscador.fill('zzzz');
      await p.waitForTimeout(350);
      if ((await visibles(p)).length) falla(`${en} buscar «zzzz» no debe mostrar apps`);
      const aviso = await p.evaluate(() => ({
        visible: /ninguna|no hay|sin resultados|no se encontr/i.test(document.querySelector('main') ? document.querySelector('main').innerText : document.body.innerText),
        anunciado: [...document.querySelectorAll('[role="status"], [aria-live]')].some((e) => e.checkVisibility() && e.textContent.trim()),
      }));
      if (!aviso.visible) falla(`${en} sin resultados falta un aviso visible`);
      if (!aviso.anunciado) falla(`${en} sin resultados falta un texto con role="status" para lectores de pantalla`);
      const titulos = await p.evaluate((g) => [...document.querySelectorAll('h2')].filter((h) => g.includes(h.textContent.trim()) && h.checkVisibility()).length, Object.keys(GRUPOS));
      if (titulos) falla(`${en} quedan ${titulos} títulos de grupo sin apps`);
      await buscador.fill('');
      await p.waitForTimeout(350);
      if (!iguales(await visibles(p), APPS)) falla(`${en} al borrar la búsqueda deben volver las diez apps`);

      for (const [nombre, esperadas] of [...Object.entries(GRUPOS), ['Todas', APPS]]) {
        const boton = p.locator('button[aria-pressed]').filter({ hasText: nombre });
        if (await boton.count() !== 1) { falla(`${en} falta el botón de filtro «${nombre}» con aria-pressed`); continue; }
        await boton.click();
        await p.waitForTimeout(350);
        if (await boton.getAttribute('aria-pressed') !== 'true') falla(`${en} el filtro «${nombre}» no queda marcado`);
        const v = await visibles(p);
        if (!iguales(v, esperadas)) falla(`${en} el filtro «${nombre}» muestra ${v.join(', ')}`);
        const alto = (await boton.boundingBox()).height;
        if (alto < 39.5) falla(`${en} el botón «${nombre}» mide ${alto.toFixed(0)} px de alto; mínimo 40`);
      }

      const cambio = p.locator('button#tema, button#btn-tema');
      if (await cambio.count() !== 1) falla(`${en} falta el botón de tema (id «tema» o «btn-tema»)`);
      else {
        if (!await cambio.evaluate((e) => Boolean(e.getAttribute('aria-label') || e.textContent.trim()))) falla(`${en} el botón de tema no tiene nombre accesible`);
        const otro = esquema === 'dark' ? 'light' : 'dark';
        await cambio.click();
        await p.waitForTimeout(500); // deja terminar la transición de color
        if (await tema() !== otro) falla(`${en} el botón de tema no cambia a «${otro}»`);
        await p.reload({ waitUntil: 'networkidle' });
        if (await tema() !== otro) falla(`${en} el tema elegido no se conserva al recargar`);
      }
      await contexto.close();
    }
  }

  const sinJs = await navegador.newContext({ javaScriptEnabled: false, viewport: { width: 1366, height: 900 } });
  const p = await sinJs.newPage();
  await p.goto(base);
  for (const a of APPS) if (!await p.locator(`a[href="${a}/"]`).isVisible()) falla(`(sin JavaScript) no se ve ${a}`);
  await navegador.close();
  servidor.close();
  console.log(`${fallas.length} fallas`);
  process.exit(fallas.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
