#!/usr/bin/env node
// Validador independiente de la tarea 088 (de Claude; Codex no lo modifica).
// Sirve web/sitio con un servidor estático local, como GitHub Pages, y abre la portada,
// cada app publicada (/agua/, /canal/, /vial/ y las que tengan app.json, como /pavimento/) en Chromium. Falla si hay errores de JavaScript, recursos 404,
// textos faltantes o archivos de publicación ausentes.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const SITIO = path.join(__dirname, 'sitio');
const fallas = [];
const falla = (m) => { fallas.push(m); console.log('FALLA', m); };
// Una app nueva entra al sitio en cuanto su carpeta tiene app.json (p. ej. /pavimento/ desde la tarea 094).
const APPS = ['agua', 'canal', 'vial', 'pavimento', 'muro', 'zapata', 'mezclas', 'columna', 'viga', 'losa']
  .filter((a) => fs.existsSync(path.join(__dirname, '..', 'apps', `frava-${a}`, 'app.json')));
const nombre = (a) => `FRAVA ${a[0].toUpperCase()}${a.slice(1)}`;
// La tarjeta del portal la hace Antigravity después de la app: mientras falta, se avisa y no se bloquea la publicación.
const portada = fs.readFileSync(path.join(__dirname, 'inicio', 'index.html'), 'utf8');
const conTarjeta = APPS.filter((a) => portada.includes(`href="${a}/"`));
for (const a of APPS) if (!conTarjeta.includes(a)) console.log(`AVISO: el portal no tiene tarjeta de ${nombre(a)}`);
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.txt': 'text/plain' };

for (const f of ['index.html', '404.html', 'CNAME', '.nojekyll', ...APPS.map((a) => `${a}/index.html`)]) {
  if (!fs.existsSync(path.join(SITIO, f))) falla(`web/sitio/${f}: no existe`);
}
if (fs.existsSync(path.join(SITIO, 'CNAME')) && fs.readFileSync(path.join(SITIO, 'CNAME'), 'utf8').trim() !== 'apps.frava.com.bo') {
  falla('web/sitio/CNAME debe contener apps.frava.com.bo');
}

// Servidor con la semántica de GitHub Pages: /x/ → /x/index.html; inexistente → 404.html con estado 404.
const servidor = http.createServer((req, res) => {
  let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let archivo = path.join(SITIO, ruta);
  if (!archivo.startsWith(SITIO)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(archivo) && fs.statSync(archivo).isDirectory()) archivo = path.join(archivo, 'index.html');
  if (!fs.existsSync(archivo) && fs.existsSync(archivo + '.html')) archivo += '.html';
  if (!fs.existsSync(archivo)) {
    res.writeHead(404, { 'content-type': 'text/html' });
    return res.end(fs.existsSync(path.join(SITIO, '404.html')) ? fs.readFileSync(path.join(SITIO, '404.html')) : '');
  }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(archivo)] || 'application/octet-stream' });
  res.end(fs.readFileSync(archivo));
});

(async () => {
  await new Promise((r) => servidor.listen(0, r));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const navegador = await chromium.launch();
  const capturas = path.join(__dirname, 'capturas');
  fs.mkdirSync(capturas, { recursive: true });
  const paginas = [
    ['/', conTarjeta.map(nombre), 'portada'],
    ...APPS.map((a) => [`/${a}/`, ['FRAVA'], a]),
  ];
  for (const [ruta, textos, nombre] of paginas) {
    for (const [ancho, alto, sufijo] of [[1366, 900, 'escritorio'], [390, 844, 'movil']]) {
      const pagina = await navegador.newPage({ viewport: { width: ancho, height: alto } });
      const errores = [];
      pagina.on('pageerror', (e) => errores.push(`pageerror: ${e.message}`));
      pagina.on('console', (m) => { if (m.type() === 'error') errores.push(`console: ${m.text()}`); });
      pagina.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(base)) errores.push(`${r.status()} ${r.url().slice(base.length)}`); });
      await pagina.goto(base + ruta, { waitUntil: 'networkidle' });
      for (const t of textos) {
        try { await pagina.getByText(t, { exact: false }).first().waitFor({ timeout: 20000 }); }
        catch { falla(`${ruta} (${sufijo}): no aparece «${t}»`); }
      }
      if (ruta === '/') {
        for (const enlace of conTarjeta.map((a) => `${a}/`)) {
          const n = await pagina.locator(`a[href$="${enlace}"]`).count();
          if (!n) falla(`/: falta el enlace a ${enlace}`);
        }
      } else {
        // La app no debe desbordar el ancho de la ventana (escritorio y móvil).
        const desborde = await pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (desborde > 2) falla(`${ruta} (${sufijo}): desborde horizontal de ${desborde} px`);
      }
      await pagina.screenshot({ path: path.join(capturas, `${nombre}-${sufijo}.png`) });
      for (const e of errores) falla(`${ruta} (${sufijo}): ${e}`);
      await pagina.close();
    }
  }
  await navegador.close();
  servidor.close();
  console.log(`${fallas.length} fallas`);
  process.exit(fallas.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
