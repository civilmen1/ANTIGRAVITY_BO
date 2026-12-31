#!/usr/bin/env node
// Validador independiente de la portada (tareas 129 y 140). Lo escribe Claude; Antigravity no lo modifica.
// Abre web/inicio directamente, sin exportar las apps. Uso, desde web/: node validar_portada.js
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { chromium } = require('playwright');

const INICIO = path.join(__dirname, 'inicio');
const APPS = ['agua', 'canal', 'vial', 'pavimento', 'muro', 'zapata', 'columna', 'viga', 'losa', 'mezclas'];
const GRUPOS = {
  'Agua y saneamiento': ['agua', 'canal'], 'Vías': ['vial', 'pavimento'],
  'Suelos y cimentaciones': ['muro', 'zapata'], 'Estructuras y materiales': ['columna', 'viga', 'losa', 'mezclas'],
};
const TEXTOS = {
  pavimento: 'Pavimentos AASHTO 93 y rígido por PCA 1984, juntas, pasadores y pisos industriales con macrofibra',
  zapata: 'Zapata aislada y combinada, capacidad de pilotes según los estratos y cabezal de pilotes',
  columna: 'Columnas de hormigón, de acero armadas con perfiles y de madera',
  losa: 'Losas en una y dos direcciones, en voladizo, nervadas y con vigueta pretensada',
  mezclas: 'Dosificación de hormigones H-10 a H-35 por ACI 211.1 y norma boliviana, y de mezclas asfálticas por Marshall',
};
const TIPOS = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const fallas = [];
const falla = (m) => { fallas.push(m); console.log('FALLA', m); };

const servidor = http.createServer((req, res) => {
  const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const archivo = path.join(INICIO, ruta === '/' ? 'index.html' : ruta);
  if (!archivo.startsWith(INICIO) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(archivo)] || 'application/octet-stream' });
  res.end(fs.readFileSync(archivo));
});

(async () => {
  await new Promise((r) => servidor.listen(0, r));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const navegador = await chromium.launch();
  const capturas = path.join(__dirname, 'capturas');
  fs.mkdirSync(capturas, { recursive: true });
  for (const [ancho, alto] of [[360, 740], [768, 1024], [1366, 900]]) {
    const pagina = await navegador.newPage({ viewport: { width: ancho, height: alto } });
    const en = `(${ancho} px)`;
    let bytes = 0;
    const pendientes = [];
    pagina.on('pageerror', (e) => falla(`${en} error de JavaScript: ${e.message}`));
    pagina.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) falla(`${en} recurso externo: ${r.url()}`); });
    pagina.on('response', (r) => {
      if (r.status() >= 400) falla(`${en} ${r.status()} ${r.url().slice(base.length)}`);
      else pendientes.push(r.body().then((b) => { bytes += b.length; }).catch(() => {}));
    });
    await pagina.goto(base + '/', { waitUntil: 'networkidle' });
    await Promise.all(pendientes);
    if (bytes > 1024 * 1024) falla(`${en} la portada pesa ${(bytes / 1024).toFixed(0)} KB; el máximo es 1024 KB`);

    const d = await pagina.evaluate(() => ({
      idioma: document.documentElement.lang, h1: document.querySelectorAll('h1').length,
      desborde: document.documentElement.scrollWidth - window.innerWidth, texto: document.body.innerText,
      resumen: (document.querySelector('meta[name="description"]') || { content: '' }).content,
      tarjetas: [...document.querySelectorAll('a[href]')].map((a) => {
        const caja = a.getBoundingClientRect();
        const img = a.querySelector('img');
        const grupo = a.closest('section');
        const titulo = grupo && grupo.querySelector('h2');
        return { href: a.getAttribute('href'), alto: caja.height, texto: a.innerText, grupo: titulo && titulo.textContent.trim(),
          img: img && img.getAttribute('src'), cargada: Boolean(img && img.complete && img.naturalWidth > 0), ancho: img && img.naturalWidth, altoImg: img && img.naturalHeight, alt: img && img.getAttribute('alt') };
      }),
    }));
    if (!d.idioma.startsWith('es')) falla(`${en} falta lang="es"`);
    if (d.h1 !== 1) falla(`${en} debe haber un solo h1 (hay ${d.h1})`);
    if (d.desborde > 2) falla(`${en} desborde horizontal de ${d.desborde} px`);
    if (/preliminar|próximamente|lorem/i.test(d.texto)) falla(`${en} hay texto de relleno o «preliminar»`);
    for (const palabra of ['agua', 'vías', 'cimentaciones', 'estructuras', 'mezclas']) {
      if (!d.resumen.toLowerCase().includes(palabra)) falla(`${en} la descripción de la página no nombra «${palabra}»`);
    }
    const huellas = new Map();
    for (const app of APPS) {
      const t = d.tarjetas.filter((x) => x.href === `${app}/`);
      if (t.length !== 1) { falla(`${en} debe haber un enlace a ${app}/ (hay ${t.length})`); continue; }
      const nombre = `FRAVA ${app[0].toUpperCase()}${app.slice(1)}`;
      if (!t[0].texto.includes(nombre)) falla(`${en} la tarjeta de ${app} no dice «${nombre}»`);
      if (TEXTOS[app] && !t[0].texto.replace(/\s+/g, ' ').includes(TEXTOS[app])) falla(`${en} la tarjeta de ${app} no dice «${TEXTOS[app]}»`);
      if (t[0].alto < 44) falla(`${en} la tarjeta de ${app} mide ${t[0].alto.toFixed(0)} px de alto; mínimo 44`);
      const esperado = Object.keys(GRUPOS).find((g) => GRUPOS[g].includes(app));
      if (t[0].grupo !== esperado) falla(`${en} ${app} debe estar en una <section> con h2 «${esperado}» (es «${t[0].grupo}»)`);
      if (!t[0].cargada) { falla(`${en} el ícono de ${app} no carga`); continue; }
      if (app === 'mezclas' && (t[0].ancho !== 512 || t[0].altoImg !== 512)) falla(`${en} mezclas.png mide ${t[0].ancho} × ${t[0].altoImg}; debe medir 512 × 512`);
      if (t[0].alt === null) falla(`${en} el ícono de ${app} no tiene atributo alt`);
      const archivo = path.join(INICIO, t[0].img);
      const huella = fs.existsSync(archivo) ? createHash('sha256').update(fs.readFileSync(archivo)).digest('hex') : t[0].img;
      if (huellas.has(huella)) falla(`${en} ${app} y ${huellas.get(huella)} usan el mismo ícono`);
      huellas.set(huella, app);
    }
    // El foco del teclado debe llegar a la primera tarjeta y verse.
    if (ancho === 1366) {
      let llega = false;
      for (let i = 0; i < 25 && !llega; i += 1) {
        await pagina.keyboard.press('Tab');
        llega = await pagina.evaluate(() => {
          const e = document.activeElement;
          if (!e || e.getAttribute('href') !== 'agua/') return false;
          const c = getComputedStyle(e);
          return (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || c.boxShadow !== 'none';
        });
      }
      if (!llega) falla(`${en} el foco del teclado no llega a la tarjeta de FRAVA Agua o no se ve`);
    }
    await pagina.screenshot({ path: path.join(capturas, `portada-${ancho}.png`), fullPage: true });
    await pagina.close();
  }
  await navegador.close();
  servidor.close();
  console.log(`${fallas.length} fallas`);
  process.exit(fallas.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
