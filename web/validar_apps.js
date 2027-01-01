#!/usr/bin/env node
// Validador independiente del rediseño de las apps (de Claude; ni Codex ni Antigravity lo modifican).
// Recorre todas las herramientas de las diez apps ya construidas en web/sitio, en teléfono y escritorio.
//   node validar_apps.js [--oscuro] [app ...]   revisa; --oscuro exige además el modo oscuro (tarea 145)
//   node validar_apps.js --referencia           vuelve a escribir referencia_apps.json (solo Claude)
// referencia_apps.json guarda los datos iniciales y los resultados de cada herramienta: el rediseño no puede cambiar ninguno.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const SITIO = path.join(__dirname, 'sitio');
const REF = path.join(__dirname, 'referencia_apps.json');
const args = process.argv.slice(2);
const crear = args.includes('--referencia');
const oscuro = args.includes('--oscuro');
const TODAS = ['agua', 'canal', 'vial', 'pavimento', 'muro', 'zapata', 'columna', 'viga', 'losa', 'mezclas'];
const pedidas = args.filter((a) => !a.startsWith('--'));
const APPS = pedidas.length ? pedidas : TODAS;
const { revisarDecimales, mismoTexto } = require('./decimales.js');
const vistas = new Map();
const falla = (donde, m) => { const k = `${donde}: ${m}`; vistas.set(k, (vistas.get(k) || 0) + 1); };

const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.webp': 'image/webp' };
const servidor = http.createServer((req, res) => {
  let f = path.join(SITIO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (f.startsWith(SITIO) && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(SITIO) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  res.end(fs.readFileSync(f));
});

// Datos de entrada y textos con números que muestra la pantalla (sin numeración de secciones, versión ni revisión).
const leerDatos = () => {
  const visible = (e) => e.checkVisibility();
  const entradas = [...document.querySelectorAll('input:not([type=checkbox]),textarea')].filter(visible).map((e) => e.value);
  const numeros = [];
  for (const e of document.querySelectorAll('div,span,h1,h2,h3')) {
    if (e.closest('svg') || !visible(e)) continue;
    const t = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('').replace(/\s+/g, ' ').trim();
    if (/\d/.test(t) && !/^\d{1,2}$|^Rev\.|^v\d|\d\/\d+\/\d{4}/.test(t)) numeros.push(t);
  }
  return { entradas, numeros: numeros.sort() };
};

const medir = (ancho) => {
  const r = [];
  const caja = (e) => e.getBoundingClientRect();
  const visible = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && caja(e).width > 0 && caja(e).height > 0;
  const rgb = (c) => { const v = c.match(/[\d.]+/g).map(Number); return v.length < 4 ? [...v, 1] : v; };
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const fondo = (e) => { for (let p = e; p; p = p.parentElement) { const c = rgb(getComputedStyle(p).backgroundColor); if (c[3] > 0.95) return c; } return [255, 255, 255, 1]; };
  const opaco = (e) => { for (let p = e; p; p = p.parentElement) if (Number(getComputedStyle(p).opacity) < 0.99) return false; return true; };
  const corto = (e) => (e.getAttribute('aria-label') || e.innerText || e.value || e.tagName).replace(/\s+/g, ' ').trim().slice(0, 40);
  if (document.documentElement.scrollWidth > innerWidth + 1) r.push(`la página desborda ${document.documentElement.scrollWidth - innerWidth} px a lo ancho`);
  // Desplazamiento lateral permitido solo dentro de una zona que lo declare (tablas anchas).
  const enTabla = (e) => { for (let p = e.parentElement; p; p = p.parentElement) if (['auto', 'scroll'].includes(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth + 1) return true; return false; };
  const textos = [];
  for (const e of document.querySelectorAll('div,span,a,h1,h2,h3,button')) {
    if (e.closest('svg') || !visible(e)) continue;
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
    const c = getComputedStyle(e); const b = caja(e); const t = corto(e);
    if (/ArchivoBlack/i.test(c.fontFamily)) r.push(`«${t}» usa Archivo Black`);
    if (c.textTransform === 'uppercase') r.push(`«${t}» está en mayúsculas forzadas`);
    if (parseFloat(c.fontSize) < 12) r.push(`«${t}» mide ${c.fontSize}; mínimo 12`);
    if (opaco(e)) {
      const a = lum(rgb(c.color)); const f = lum(fondo(e)); const k = (Math.max(a, f) + 0.05) / (Math.min(a, f) + 0.05);
      const grande = parseFloat(c.fontSize) >= 24 || (parseFloat(c.fontSize) >= 18.66 && Number(c.fontWeight) >= 700);
      if (k < (grande ? 3 : 4.5)) r.push(`«${t}» tiene contraste ${k.toFixed(1)}`);
    }
    if (!enTabla(e) && (b.left < -1 || b.right > ancho + 1)) r.push(`«${t}» queda cortado a lo ancho`);
    if (c.display !== 'inline') textos.push([e, b, t]);
  }
  for (let i = 0; i < textos.length; i++) for (let j = i + 1; j < textos.length; j++) {
    const [a, x, p] = textos[i]; const [b, y, q] = textos[j];
    if (a.contains(b) || b.contains(a) || enTabla(a) || enTabla(b)) continue;
    const dx = Math.min(x.right, y.right) - Math.max(x.left, y.left); const dy = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
    if (dx > 3 && dy > 3) r.push(`«${p}» se encima con «${q}»`);
  }
  // Una palabra sola nunca se parte en dos renglones.
  for (const [e, b, t] of textos) {
    if (e.childElementCount || /[\s\-\/·]/.test(e.textContent.trim())) continue;
    const rango = document.createRange(); rango.selectNodeContents(e);
    if (new Set([...rango.getClientRects()].map((c) => Math.round(c.top))).size > 1) r.push(`«${t}» se parte en dos renglones`);
  }
  for (const e of document.querySelectorAll('[role=button],[role=switch],button,input:not([type=checkbox]),textarea')) {
    if (!visible(e)) continue;
    const caj = e.matches('input,textarea') ? e.parentElement : e; const b = caja(caj);
    if (b.height < 43.5) r.push(`«${corto(e)}» mide ${Math.round(b.height)} px de alto; mínimo 44`);
    if (b.height < 400 && parseFloat(getComputedStyle(caj).borderTopWidth) > 1.1) r.push(`«${corto(e)}» tiene borde de más de 1 px`);
  }
  // Un panel de dibujo sin dibujo no puede ocupar media pantalla en blanco.
  for (const e of document.querySelectorAll('div')) {
    if (visible(e) && /Datos no válidos/.test(e.textContent) && !e.querySelector('svg,input') && caja(e).height > 160 && e.innerText.length < 160) { r.push('el panel de dibujo queda vacío: muestra un aviso breve de lo que falta'); break; }
  }
  return r;
};
const brillo = () => { for (const e of [document.elementFromPoint(3, innerHeight / 2), document.body]) for (let p = e; p; p = p.parentElement) { const v = getComputedStyle(p).backgroundColor.match(/[\d.]+/g).map(Number); if (v.length < 4 || v[3] > 0.95) return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) < 128 ? 'dark' : 'light'; } return 'light'; };
const menuDe = (a) => { const m = require(path.join(__dirname, '..', 'apps', `frava-${a}`, 'src', 'ui', 'menu.js')); return m.MENU || m.OBRAS; };

(async () => {
  await new Promise((r) => servidor.listen(0, r));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const nav = await chromium.launch();
  const ref = crear ? {} : JSON.parse(fs.readFileSync(REF, 'utf8'));
  const capturas = path.join(__dirname, 'capturas'); fs.mkdirSync(capturas, { recursive: true });
  const temas = oscuro ? ['light', 'dark'] : ['light'];
  for (const app of APPS) for (const colorScheme of temas) for (const ancho of crear ? [390] : [360, 1366]) {
    const en = `${app} ${colorScheme} ${ancho} px`;
    const ctx = await nav.newContext({ viewport: { width: ancho, height: 820 }, colorScheme });
    const p = await ctx.newPage();
    p.setDefaultTimeout(15000);
    p.on('pageerror', (e) => falla(en, `error de JavaScript: ${e.message.slice(0, 120)}`));
    const revisar = async (donde) => {
      if (crear) return;
      for (const m of await p.evaluate(medir, ancho)) falla(`${en} · ${donde}`, m);
      if (oscuro && await p.evaluate(brillo) !== colorScheme) falla(`${en} · ${donde}`, `el fondo no corresponde al modo ${colorScheme}`);
    };
    try {
      await p.goto(`${base}/${app}/`, { waitUntil: 'load' });
      const depto = p.getByText('La Paz', { exact: true }).first();
      await depto.waitFor(); await p.waitForTimeout(400);
      if (!crear && await p.getByText(/\d\d\/10/).count()) falla(en, 'la portada todavía muestra la numeración «NN/10»');
      if (!crear && await p.getByText(/en el celular/).count()) falla(en, 'la portada dice «en el celular», pero también se usa en la computadora');
      await revisar('departamento');
      if (!crear) await p.screenshot({ path: path.join(capturas, `app-${app}-${colorScheme}-${ancho}-0-departamento.png`) });
      await depto.click(); await p.waitForTimeout(400);
      const obras = menuDe(app);
      const boton = (o) => p.locator(`[role=button][aria-label^="${o.titulo}."]:visible`).first();
      for (const o of obras) {
        const b = await boton(o).boundingBox();
        if (!b) falla(`${en} · menú`, `no aparece «${o.titulo}»`);
        else if (!crear && (b.x < 0 || b.x + b.width > ancho)) falla(`${en} · menú`, `«${o.titulo}» queda fuera de la pantalla`);
      }
      await revisar('menú');
      if (!crear) await p.screenshot({ path: path.join(capturas, `app-${app}-${colorScheme}-${ancho}-1-menu.png`) });
      if (oscuro) {
        const cambio = p.locator('[role=button][aria-label*="modo"]:visible').first();
        if (!await cambio.count()) falla(en, 'falta el botón de tema (aria-label «Cambiar a modo oscuro/claro»)');
        else {
          const otro = colorScheme === 'dark' ? 'light' : 'dark';
          await cambio.click(); await p.waitForTimeout(500);
          if (await p.evaluate(brillo) !== otro) falla(en, `el botón de tema no cambia a ${otro}`);
          await p.reload({ waitUntil: 'load' }); await boton(obras[0]).waitFor(); await p.waitForTimeout(400);
          if (await p.evaluate(brillo) !== otro) falla(en, 'el tema elegido no se conserva al volver a abrir');
          await p.locator('[role=button][aria-label*="modo"]:visible').first().click(); await p.waitForTimeout(500);
          // Cambiar el tema no borra lo escrito en una herramienta abierta.
          const conDatos = obras.find((o) => ref[app][o.id].entradas.length);
          const campo = p.locator('input:not([type=checkbox]):visible').first();
          await boton(conDatos).click(); await p.waitForTimeout(500);
          const original = await campo.inputValue(); await campo.fill('7.25');
          const inicio = p.locator('[role=button]:visible').filter({ hasText: 'Inicio' }).first();
          await inicio.click(); await p.waitForTimeout(250);
          await p.locator('[role=button][aria-label*="modo"]:visible').first().click(); await p.waitForTimeout(500);
          await boton(conDatos).click(); await p.waitForTimeout(500);
          if (await campo.inputValue() !== '7.25') falla(en, 'al cambiar el tema se pierde lo escrito en la herramienta');
          await campo.fill(original); await inicio.click(); await p.waitForTimeout(250);
          await p.locator('[role=button][aria-label*="modo"]:visible').first().click(); await p.waitForTimeout(500);
        }
      }
      for (const o of obras) {
        await boton(o).click(); await p.waitForTimeout(700);
        const datos = await p.evaluate(leerDatos);
        for (const m of revisarDecimales(datos.numeros.map((t) => ['resultado', t]), datos.entradas)) falla(`${en} · ${o.id}`, m);
        if (crear) (ref[app] ??= {})[o.id] = datos;
        else {
          const antes = ref[app]?.[o.id];
          if (o.id === 'costos' && !await p.getByText(/Comparación económica no realizada/).count()) falla(`${en} · ${o.id}`, 'debe abrir sin precios y decir «Comparación económica no realizada»');
          // La comparación económica abre vacía: sin referencia basta con la regla anterior. «losaCimentacion» es nueva (tarea 209) y aún no tiene.
          if (!antes) { if (!['costos', 'losaCimentacion'].includes(o.id)) falla(`${en} · ${o.id}`, 'no está en referencia_apps.json'); }
          else {
            if (JSON.stringify(antes.entradas) !== JSON.stringify(datos.entradas)) falla(`${en} · ${o.id}`, `cambiaron los datos iniciales: ${JSON.stringify(antes.entradas).slice(0, 90)} → ${JSON.stringify(datos.entradas).slice(0, 90)}`);
            const quedan = [...datos.numeros];
            for (const n of antes.numeros) { let i = quedan.indexOf(n); if (i < 0) i = quedan.findIndex((x) => mismoTexto(x, n)); if (i < 0) falla(`${en} · ${o.id}`, `ya no aparece «${n.slice(0, 80)}»`); else quedan.splice(i, 1); }
          }
          await revisar(o.id);
          if (o === obras[0]) await p.screenshot({ path: path.join(capturas, `app-${app}-${colorScheme}-${ancho}-2-${o.id}.png`) });
        }
        await p.locator('[role=button]:visible').filter({ hasText: 'Inicio' }).first().click(); await p.waitForTimeout(250);
      }
    } catch (e) { falla(en, `el recorrido se detuvo: ${e.message.split('\n')[0].slice(0, 160)}`); }
    await ctx.close();
  }
  await nav.close(); servidor.close();
  if (crear) { fs.writeFileSync(REF, JSON.stringify(ref, null, 1) + '\n'); console.log(`referencia: ${Object.values(ref).reduce((n, a) => n + Object.keys(a).length, 0)} herramientas`); }
  const lista = [...vistas]; const tope = 250;
  for (const [k, n] of lista.slice(0, tope)) console.log('FALLA', k, n > 1 ? `(×${n})` : '');
  if (lista.length > tope) console.log(`… y ${lista.length - tope} más; revisa una sola app con: node validar_apps.js agua`);
  console.log(`${vistas.size} fallas`);
  process.exit(vistas.size ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
