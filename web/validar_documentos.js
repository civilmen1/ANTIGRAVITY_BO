#!/usr/bin/env node
// Validador independiente de memorias y láminas (de Claude; ni Codex ni Antigravity lo modifican).
// Abre cada herramienta en la web construida, pulsa todos los botones «Ver…» y revisa el documento que recibe el usuario.
//   node validar_documentos.js [app ...]     revisa
//   node validar_documentos.js --referencia  vuelve a escribir referencia_documentos.json (solo Claude)
// Los PDF y los HTML quedan en web/capturas/documentos/ para mirarlos.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { revisarDesarrollo, circulares, MINIMOS } = require('./desarrollo');

const SITIO = path.join(__dirname, 'sitio');
const REF = path.join(__dirname, 'referencia_documentos.json');
const SALIDA = path.join(__dirname, 'capturas', 'documentos');
const crear = process.argv.includes('--referencia');
const TODAS = ['agua', 'canal', 'vial', 'pavimento', 'muro', 'zapata', 'columna', 'viga', 'losa', 'mezclas'];
const pedidas = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const APPS = pedidas.length ? pedidas : TODAS;
// Comparan muchas soluciones en una sola tabla: no llevan la tabla de cuatro columnas ni un veredicto único.
const COMPARATIVAS = ['viga-alternativas', 'mezclas-catalogo', 'pavimento-costos', 'muro-costos', 'zapata-costos', 'columna-costos', 'viga-costos', 'losa-costos', 'canal-costos', 'agua-costos', 'vial-costos', 'mezclas-costos'];
// Apps cuyas láminas ya siguen la composición de la tarea 148. Las demás se agregan en su tarea.
const LAMINAS = { viga: 1, zapata: 1, columna: 1, losa: 1, muro: 1, vial: 1, pavimento: 1, agua: 1, canal: 1 };
const CON_ACERO = /^(viga-(plano|sismica-1)|zapata-(verificar|combinada|medianera|corrida|losaCimentacion|cabezal)|columna-(diagrama|verificar)|losa-(unaDireccion|nervada|sinVigas-1)|muro-armado|vial-estructura-1)/;
const CON_PLANILLA = /^(viga-(plano|sismica-1)|zapata-(verificar|combinada|medianera|corrida|losaCimentacion|cabezal)|columna-(diagrama|verificar)|losa-(unaDireccion|nervada|sinVigas-1)|muro-armado)/;
// Herramientas que abrían vacías hasta la tarea 154: sus documentos tienen que abrirse y se revisan aunque no haya referencia.
const NUEVOS = ['captacion-0', 'captacion-1', 'poblacion-0', 'aduccion-0', 'aduccion-1', 'tanque-0', 'tanque-1', 'rompePresion-0', 'rompePresion-1', 'red-0', 'red-1',
  'sanitario-0', 'sanitario-1', 'sanitario-2', 'pluvial-0', 'pluvial-1'].map((x) => `agua-${x}`).concat('muro-talud-0', 'muro-talud-1', 'zapata-dimensionar-0', 'zapata-dimensionar-1', 'losa-plano-0',
  'columna-acero-armada-0', 'columna-acero-armada-1', 'columna-madera-0', 'columna-madera-1');
// Obra de la tarea 166: se exige desde que aparece en el menú de Agua.
if (require('../apps/frava-agua/src/ui/menu.js').OBRAS.some((o) => o.id === 'camarasPurga')) NUEVOS.push('agua-camarasPurga-0', 'agua-camarasPurga-1');
// Obra de la tarea 171.
if (require('../apps/frava-mezclas/src/ui/menu.js').OBRAS.some((o) => o.id === 'asfalto')) NUEVOS.push('mezclas-asfalto-0');
// Obra de la tarea 194. Abre sin precios y sin memoria: el documento se revisa con el ejemplo publicado.
if (require('../apps/frava-pavimento/src/ui/menu.js').OBRAS.some((o) => o.id === 'costos')) NUEVOS.push('pavimento-costos-0');
// Obra de la tarea 196: la misma comparación en Muro.
if (require('../apps/frava-muro/src/ui/menu.js').OBRAS.some((o) => o.id === 'costos')) NUEVOS.push('muro-costos-0');
// Obra de la tarea 197.
if (require('../apps/frava-zapata/src/ui/menu.js').OBRAS.some((o) => o.id === 'costos')) NUEVOS.push('zapata-costos-0');
// Obra de la tarea 198.
if (require('../apps/frava-columna/src/ui/menu.js').MENU.some((o) => o.id === 'costos')) NUEVOS.push('columna-costos-0');
// Obra de la tarea 199.
if ((({ MENU, OBRAS }) => MENU ?? OBRAS)(require('../apps/frava-viga/src/ui/menu.js')).some((o) => o.id === 'costos')) NUEVOS.push('viga-costos-0');
// Obra de la tarea 200.
if ((({ MENU, OBRAS }) => MENU ?? OBRAS)(require('../apps/frava-losa/src/ui/menu.js')).some((o) => o.id === 'costos')) NUEVOS.push('losa-costos-0');
// Obra de la tarea 201.
if ((({ MENU, OBRAS }) => MENU ?? OBRAS)(require('../apps/frava-canal/src/ui/menu.js')).some((o) => o.id === 'costos')) NUEVOS.push('canal-costos-0');
// Obra de la tarea 202.
if ((({ MENU, OBRAS }) => MENU ?? OBRAS)(require('../apps/frava-agua/src/ui/menu.js')).some((o) => o.id === 'costos')) NUEVOS.push('agua-costos-0');
// Obra de la tarea 203.
if ((({ MENU, OBRAS }) => MENU ?? OBRAS)(require('../apps/frava-vial/src/ui/menu.js')).some((o) => o.id === 'costos')) NUEVOS.push('vial-costos-0');
// Obra de la tarea 204.
if ((({ MENU, OBRAS }) => MENU ?? OBRAS)(require('../apps/frava-mezclas/src/ui/menu.js')).some((o) => o.id === 'costos')) NUEVOS.push('mezclas-costos-0');
// Obra de la tarea 207.
if (require('../apps/frava-zapata/src/ui/menu.js').OBRAS.some((o) => o.id === 'medianera')) NUEVOS.push('zapata-medianera-0', 'zapata-medianera-1');
// Obra de la tarea 208.
if (require('../apps/frava-zapata/src/ui/menu.js').OBRAS.some((o) => o.id === 'corrida')) NUEVOS.push('zapata-corrida-0', 'zapata-corrida-1');
// Obra de la tarea 209.
if (require('../apps/frava-zapata/src/ui/menu.js').OBRAS.some((o) => o.id === 'losaCimentacion')) NUEVOS.push('zapata-losaCimentacion-0', 'zapata-losaCimentacion-1');
// La referencia guarda algún dato sin redondear («128.52517…»): vale el mismo número con menos decimales.
const { leerTextos, revisarDecimales, ocultos, redondeado } = require('./decimales.js');
const fallas = new Set();
const falla = (doc, m) => fallas.add(`${doc}: ${m}`);

const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf' };
const servidor = http.createServer((req, res) => {
  let f = path.join(SITIO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (f.startsWith(SITIO) && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(SITIO) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  res.end(fs.readFileSync(f));
});

// Números de las tablas de la memoria, con punto decimal; sin la fecha ni el cuadro de revisiones.
const numerosDe = () => {
  const r = [];
  for (const c of document.querySelectorAll('table:not(.meta):not(.firmas) td')) {
    const t = c.textContent;
    if (/\d\/\d+\/\d{4}/.test(c.closest('tr').textContent)) continue;
    r.push(...(t.replace(/(\d),(\d)/g, '$1.$2').match(/\d+(\.\d+)?/g) || []));
  }
  return r.sort();
};

// Números de una lámina, como conjunto: la composición puede cambiar, los valores no.
const numerosLamina = () => {
  const r = new Set();
  for (const t of document.querySelectorAll('svg text')) {
    // Las escalas cambian con la composición y las notas se redactan de nuevo: no son valores del cálculo.
    if (/\d\/\d+\/\d{4}|ISO 128|^\d+\. |Escala|Esc\. |^(H )?1:\d+( · V 1:\d+)?$|HOJA|REV\./.test(t.textContent.trim())) continue;
    if (Number(t.getAttribute('x')) === 16 && Number(t.getAttribute('y')) >= 246) continue;
    for (const n of t.textContent.replace(/(\d),(\d)/g, '$1.$2').match(/\d+(\.\d+)?/g) || []) r.add(n);
  }
  return [...r].sort();
};

const revisarLamina = ([acero, planilla]) => {
  const r = [];
  const s = document.querySelector('svg'); const b = s.getBoundingClientRect(); const e = b.width / 420;
  const malos = {};
  for (const t of s.querySelectorAll('text')) {
    const h = parseFloat(getComputedStyle(t).fontSize);
    if (t.textContent.trim() && ![2.5, 3.5, 5, 7, 10].some((x) => Math.abs(x - h) < 0.02)) malos[h.toFixed(2)] = (malos[h.toFixed(2)] || 0) + 1;
  }
  if (Object.keys(malos).length) r.push(`alturas de texto fuera de la serie ISO 3098 (2.5, 3.5, 5, 7, 10): ${Object.entries(malos).map(([h, n]) => `${h} mm × ${n}`).join(', ')}`);
  const textos = [...s.querySelectorAll('text')];
  for (const t of textos) if (/cotejo|formato anterior|[A-Za-z]_[A-Za-z]/.test(t.textContent)) r.push(`texto interno en la lámina: «${t.textContent.trim().slice(0, 40)}»`);
  const notas = textos.filter((t) => Number(t.getAttribute('x')) === 16 && Number(t.getAttribute('y')) >= 246).map((t) => t.textContent.trim());
  if (notas.length && !/^1\. /.test(notas[0])) r.push(`las notas van numeradas (1., 2., …): «${notas[0].slice(0, 30)}»`);
  const cuadro = new Set(textos.filter((t) => Number(t.getAttribute('x')) === 292 && Number(t.getAttribute('y')) < 130).map((t) => parseFloat(getComputedStyle(t).fontSize).toFixed(1)));
  if ([...cuadro].some((h) => h !== '2.5' && h !== '3.5') || cuadro.size > 2) r.push(`el cuadro de datos usa alturas ${[...cuadro].join(', ')} mm`);
  // Mayor rectángulo vacío dentro del marco, en celdas de 5 mm.
  const W = 80; const H = 55; const g = Array.from({ length: H }, () => Array(W).fill(0));
  for (const el of s.querySelectorAll('text,line,polyline,polygon,rect,circle,path')) {
    const q = el.getBoundingClientRect(); const x = (q.left - b.left) / e - 10; const y = (q.top - b.top) / e - 10; const w = q.width / e; const h = q.height / e;
    if (w > 200 && h > 100) continue; // marcos y fondos no ocupan la hoja
    for (let j = Math.max(0, Math.floor(y / 5)); j <= Math.min(H - 1, Math.floor((y + h) / 5)); j++) for (let i = Math.max(0, Math.floor(x / 5)); i <= Math.min(W - 1, Math.floor((x + w) / 5)); i++) g[j][i] = 1;
  }
  const alto = Array(W).fill(0); let m = [0];
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) alto[i] = g[j][i] ? 0 : alto[i] + 1;
    for (let i = 0; i < W; i++) { let h = 99; for (let k = i; k < W && alto[k]; k++) { h = Math.min(h, alto[k]); const a = h * (k - i + 1) * 25; if (a > m[0]) m = [a, (k - i + 1) * 5, h * 5, 10 + i * 5, 10 + (j - h + 1) * 5]; } }
  }
  if (m[0] > 9000) r.push(`hueco vacío de ${m[1]} × ${m[2]} mm en x ${m[3]}, y ${m[4]} (máximo 9000 mm²)`);
  const vistas = [...s.querySelectorAll('g[data-vista]')];
  if (vistas.length < 3) r.push(`hay ${vistas.length} vistas marcadas con <g data-vista="…">; se piden al menos 3`);
  const iso = vistas.find((v) => /ISOM/.test(v.dataset.vista));
  if (!iso) r.push('falta la vista isométrica (data-vista="VISTA ISOMÉTRICA")');
  else {
    const q = iso.getBoundingClientRect();
    if ((q.width / e) * (q.height / e) < 5000) r.push(`la vista isométrica mide ${Math.round(q.width / e)} × ${Math.round(q.height / e)} mm: muy pequeña`);
    const barras = [...iso.querySelectorAll('polyline,line,polygon,path,circle')].filter((x) => /#B52323/i.test(x.outerHTML)).length;
    if (acero && barras < 6) r.push(`la vista isométrica muestra ${barras} barras; debe verse el armado`);
  }
  // Un texto cruzado por una línea no se lee. El achurado sí puede pasar por detrás.
  const cruza = (q, [a, b], [c, d]) => {
    let t0 = 0; let t1 = 1; // recorte de Liang-Barsky
    for (const [p, v] of [[a - c, a - q[0]], [c - a, q[2] - a], [b - d, b - q[1]], [d - b, q[3] - b]]) {
      if (p === 0) { if (v < 0) return false; } else { const u = v / p; if (p < 0) t0 = Math.max(t0, u); else t1 = Math.min(t1, u); }
    }
    return t0 < t1;
  };
  const segmentos = [...s.querySelectorAll('line,polyline')].filter((x) => !/#B9AC94/i.test(x.outerHTML)).flatMap((x) => {
    const m = x.getScreenCTM(); const pts = x.tagName === 'line' ? [['x1', 'y1'], ['x2', 'y2']].map((n) => n.map((a) => x[a].baseVal.value)) : [...x.points].map((o) => [o.x, o.y]);
    const w = pts.map(([u, v]) => [m.a * u + m.c * v + m.e, m.b * u + m.d * v + m.f]);
    return w.slice(1).map((o, i) => [w[i], o]);
  });
  const cruzados = [];
  for (const t of s.querySelectorAll('text')) {
    if (!t.textContent.trim()) continue;
    const q = t.getBoundingClientRect(); const mx = Math.min(q.width, q.height) * 0.28;
    const caja = [q.left + mx * 0.4, q.top + mx, q.right - mx * 0.4, q.bottom - mx];
    if (segmentos.some(([a, c]) => cruza(caja, a, c))) cruzados.push(t.textContent.trim().slice(0, 24));
  }
  if (cruzados.length) r.push(`textos cruzados por líneas: ${cruzados.map((x) => `«${x}»`).join(', ')}`);
  if (planilla && ![...s.querySelectorAll('text')].some((t) => /sin ganchos|incluyen su gancho/i.test(t.textContent))) r.push('la planilla debe avisar que sus longitudes son «sin ganchos, empalmes ni anclajes» o que incluyen el gancho');
  if (planilla && !([...s.querySelectorAll('text')].some((t) => /PLANILLA DE ACEROS/.test(t.textContent)) && [...s.querySelectorAll('text')].some((t) => /^Total/.test(t.textContent.trim())))) r.push('falta la planilla de aceros con su total en la lámina');
  for (const c of s.querySelectorAll('text')) if (/\d,\d/.test(c.textContent)) r.push(`coma decimal en «${c.textContent.trim().slice(0, 40)}»`);
  return r;
};

const revisarSvg = () => {
  const r = [];
  for (const svg of document.querySelectorAll('svg')) {
    const marco = svg.getBoundingClientRect();
    const textos = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim())
      .map((t) => [t.getBoundingClientRect(), t.textContent.trim().slice(0, 30)]).filter(([b]) => b.width && b.height);
    for (const [b, t] of textos) if (b.left < marco.left - 1 || b.right > marco.right + 1 || b.top < marco.top - 1 || b.bottom > marco.bottom + 1) r.push(`«${t}» se sale del dibujo`);
    for (let i = 0; i < textos.length; i++) for (let j = i + 1; j < textos.length; j++) {
      const [a, p] = textos[i]; const [b, q] = textos[j];
      const dx = Math.min(a.right, b.right) - Math.max(a.left, b.left); const dy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (dx > 1 && dy > 0.35 * Math.min(a.height, b.height, a.width, b.width)) r.push(`«${p}» se encima con «${q}»`);
    }
  }
  return r;
};

// Filas del desarrollo numérico y valores calculados de Verificaciones.
const leerDesarrollo = () => {
  const t = (e) => (e?.textContent || '').replace(/\s+/g, ' ').trim();
  const h2 = [...document.querySelectorAll('h2')].map(t);
  const metodo = [...document.querySelectorAll('h2')].find((h) => /Método y ecuaciones$/.test(h.textContent));
  const antes = (e) => metodo && e.compareDocumentPosition(metodo) & 4;
  const entradas = [...document.querySelectorAll('table:not(.meta) td')].filter(antes).map(t).filter((x) => /^[-−]?\d+(\.\d+)?$/.test(x)).map((x) => Number(x.replace('−', '-')));
  return { titulos: h2, entradas, pasos: [...document.querySelectorAll('table.desarrollo tr[data-paso]')].map((f) => ['.concepto', '.formula', '.sustitucion', '.valor', '.unidad'].map((c) => t(f.querySelector(c)))),
    calculados: [...document.querySelectorAll('.controles tbody tr')].map((f) => [t(f.children[0]), t(f.children[1])]) };
};

const revisarMemoria = (comparativa) => {
  const r = [];
  const texto = (e) => e.textContent.replace(/\s+/g, ' ').trim();
  const h2 = [...document.querySelectorAll('h2')];
  h2.forEach((h, i) => { if (!texto(h).startsWith(`${i + 1}. `)) r.push(`la sección «${texto(h)}» debería ser la ${i + 1}`); });
  if (h2[0] && !/^1\. Datos de entrada$/.test(texto(h2[0]))) r.push(`la primera sección es «${texto(h2[0])}», no «1. Datos de entrada»`);
  const res = document.querySelector('.resumen');
  if (!res) r.push('falta el resumen (.resumen) debajo de la cabecera');
  else {
    if (h2[0] && !(res.compareDocumentPosition(h2[0]) & Node.DOCUMENT_POSITION_FOLLOWING)) r.push('el resumen va antes de la primera sección');
    const datos = res.querySelectorAll('.dato').length;
    if (datos < 2 || datos > 6) r.push(`el resumen tiene ${datos} datos; deben ser de 2 a 6`);
    if (!comparativa && !/Cumple|No cumple|Sin límites que verificar|Con observaciones/.test(texto(res))) r.push('el resumen no dice el veredicto');
  }
  const ver = h2.find((h) => /Verificaciones/.test(texto(h)));
  if (!ver) r.push('falta la sección Verificaciones');
  else if (!comparativa) {
    const partes = []; for (let e = ver.nextElementSibling; e && e.tagName !== 'H2' && !e.querySelector('h2'); e = e.nextElementSibling) partes.push(e);
    const tablas = partes.flatMap((e) => e.tagName === 'TABLE' ? [e] : [...e.querySelectorAll('table')]);
    const buena = tablas.find((t) => ['Comprobación', 'Calculado', 'Límite', 'Estado'].every((c, i) => texto(t.querySelectorAll('thead th')[i] || document.createElement('i')) === c));
    if (!buena) { if (!partes.some((e) => /Sin límites que verificar/.test(texto(e)))) r.push('Verificaciones no tiene la tabla Comprobación | Calculado | Límite | Estado'); }
    else for (const tr of buena.querySelectorAll('tbody tr')) {
      const c = [...tr.children].map(texto);
      if (!c[1] || c[1] === '—') r.push(`«${c[0]}» no muestra el valor calculado`);
      if (/^A?s? ?provisto|requerido/i.test(c[1]) && !/As|mm²/.test(c[2])) r.push(`«${c[0]}» compara acero con «${c[2]}»: el límite va en la misma magnitud`);
      if (/^≥ 0(\.0*)? /.test(c[2])) r.push(`«${c[0]}» tiene un límite vacío «${c[2]}»`);
      const [x, y] = [c[1], c[2]].map((s) => s.match(/\d+\.\d+/)?.[0]);
      if (/Flexión/.test(c[0]) && x && x === y) r.push(`«${c[0]}» repite ${x} en Calculado y en Límite: no compara nada`);
      if (!/^(Cumple|No cumple|Aviso|No verificado)$/.test(c[3] || '')) r.push(`«${c[0]}» tiene el estado «${c[3]}»`);
    }
  }
  if (res && ver && !comparativa) {
    const estados = [...document.querySelectorAll('.controles tbody tr')].map((tr) => texto(tr.children[3] || tr));
    const dicho = texto(res);
    if (estados.some((e) => /^(Aviso|No verificado)$/.test(e)) && /global · Cumple/.test(dicho)) r.push('el resumen dice «Cumple» y hay comprobaciones con «Aviso» o «No verificado»');
    if (/rige (Diámetro|Cabida|Separación|Espesor mínimo|Ancho mínimo|Altura mínima|Acero mínimo|Tabla 3)/.test(dicho) && /global · Cumple/.test(dicho)) r.push(`el resumen dice que rige una medida mínima de detalle: «${dicho.slice(0, 70)}»`);
    for (const d of res.querySelectorAll('.dato')) if (/\d\.\d{4,}/.test(texto(d))) r.push(`el dato «${texto(d)}» del resumen lleva demasiados decimales`);
  }
  const vistas = new Map();
  for (const t of document.querySelectorAll('table:not(.meta):not(.firmas):not(.controles):not(.desarrollo)')) for (const tr of t.querySelectorAll('tbody tr')) {
    const [n, v] = [...tr.children].map(texto);
    if (v && /\d/.test(v)) { const k = `${n}|${v}`; if (!vistas.has(k)) vistas.set(k, new Set()); vistas.get(k).add(t); }
  }
  const repetidas = [...vistas].filter(([, ts]) => ts.size > 1).length;
  if (repetidas > 8) r.push(`${repetidas} filas de datos salen en dos tablas`);
  const copia = document.body.cloneNode(true); copia.querySelectorAll('style,script').forEach((e) => e.remove());
  const plano = [...copia.querySelectorAll('td,th,p,li,text,figcaption,h3,div')].filter((e) => !e.querySelector('td,p,li,text,div')).map((e) => e.textContent).join('\n');
  const comas = [...new Set(plano.match(/\d+,\d+/g) || [])];
  if (comas.length) r.push(`usa coma decimal en ${comas.length} valores: ${comas.slice(0, 5).join(' ')}`);
  for (const c of copia.querySelectorAll('td')) if (/^[a-z]{2,}[A-Z][a-zA-Z]*$|^(trabazon|pvc|hw|dw|harmon|babbit|auto|paz-baja|ladera|tirolesa)$/.test(c.textContent.trim())) r.push(`«${c.textContent.trim()}» es un nombre interno`);
  const largos = [...new Set(plano.match(/\d+\.\d{7,}/g) || [])].filter((n) => !['0.0980665', '0.00689476', '4.4482216', '0.45359237'].includes(n) && !/^0\.0+[1-9]\d$/.test(n));
  if (largos.length) r.push(`números sin redondear: ${largos.slice(0, 4).join(' ')}`);
  for (const tr of copia.querySelectorAll('tr')) if (/^(Orificios|Cámaras|Tramos|Unidades|Barras|Número de)/.test(texto(tr.children[0] || tr)) && /^\d+\.0+$/.test(texto(tr.children[1] || tr))) r.push(`«${texto(tr.children[0])}» es una cantidad y lleva decimales: ${texto(tr.children[1])}`);
  const codigo = document.querySelector('.meta')?.textContent.match(/F[A-Z]{1,2}-\S+?(?=\s|$)/)?.[0] || '';
  if (!/^F[A-Z]{1,2}-[A-Z0-9]+-[0-9A-F]{6}/.test(codigo)) r.push(`el código «${codigo}» no tiene la forma FX-TIPO-123ABC en mayúsculas`);
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('svg') || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
    const c = getComputedStyle(e);
    if (c.textTransform === 'uppercase') r.push('hay títulos en mayúsculas forzadas');
    if (parseFloat(c.fontSize) < 10.6 && !e.closest('sup,sub')) r.push(`«${texto(e).slice(0, 25)}» mide menos de 8 pt`);
  }
  const css = [...document.querySelectorAll('style')].map((s) => s.textContent).join('');
  if (!/counter\(page\)/.test(css) || !/counter\(pages\)/.test(css)) r.push('las páginas no llevan número («Página n de m» en @page)');
  const control = document.querySelector('.control');
  if (!control || !control.querySelector('.firmas') || !/Historial de revisiones/.test(texto(control))) r.push('las firmas y el historial van juntos en un bloque .control');
  else if (getComputedStyle(control).breakInside !== 'avoid') r.push('el bloque .control se puede partir entre dos páginas');
  return [...new Set(r)];
};

(async () => {
  await new Promise((r) => servidor.listen(0, r));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const nav = await chromium.launch();
  const ref = crear ? {} : JSON.parse(fs.readFileSync(REF, 'utf8'));
  fs.mkdirSync(SALIDA, { recursive: true });
  const hoja = await (await nav.newContext({ viewport: { width: 794, height: 1123 } })).newPage();
  let total = 0;
  for (const app of APPS) {
    const p = await (await nav.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
    p.setDefaultTimeout(15000);
    await p.addInitScript(() => {
      window.docs = [];
      window.open = () => ({ document: { open() {}, write(h) { window.docs.push(h); }, close() {}, readyState: 'complete', title: 'x' }, focus() {}, print() {}, addEventListener() {} });
    });
    await p.goto(`${base}/${app}/`);
    await p.getByText('La Paz', { exact: true }).first().click();
    const vistos = new Set();
    const menu = require(path.join(__dirname, '..', 'apps', `frava-${app}`, 'src', 'ui', 'menu.js'));
    for (const o of menu.MENU || menu.OBRAS) {
      await p.locator(`[role=button][aria-label^="${o.titulo}."]:visible`).first().click(); await p.waitForTimeout(500);
      if (o.id === 'costos') { await p.locator('[role=button]:visible').filter({ hasText: /^Cargar ejemplo$/ }).first().click(); await p.waitForTimeout(400); }
      const calcular = p.locator('[role=button]:visible').filter({ hasText: /^Calcular$/ });
      if (await calcular.count()) { await calcular.first().click(); await p.waitForTimeout(300); }
      const botones = p.locator('[role=button]:visible').filter({ hasText: /^Ver( |$)/ });
      for (let i = 0; i < await botones.count(); i++) {
        if (await botones.nth(i).getAttribute('aria-disabled') === 'true') continue;
        await p.evaluate(() => { window.docs = []; }); await botones.nth(i).click(); await p.waitForTimeout(350);
        const html = (await p.evaluate(() => window.docs))[0];
        const id = `${app}-${o.id}-${i}`;
        if (!html) { falla(id, 'el botón no abre ningún documento'); continue; }
        vistos.add(id); total++;
        await hoja.setContent(html, { waitUntil: 'load' });
        fs.writeFileSync(path.join(SALIDA, `${id}.html`), html);
        await hoja.pdf({ path: path.join(SALIDA, `${id}.pdf`), preferCSSPageSize: true, printBackground: true });
        const memoria = /Control del documento/.test(html);
        const actual = memoria ? { numeros: await hoja.evaluate(numerosDe) } : { lamina: await hoja.evaluate(numerosLamina) };
        if (crear) { ref[id] = actual; continue; }
        const antes = ref[id];
        if (!antes && !NUEVOS.includes(id)) falla(id, 'documento nuevo: no está en la referencia');
        if (memoria && antes) {
          const quedan = [...actual.numeros]; const faltan = [];
          // La memoria de la estructura del cajón imprimía dos veces los mismos datos: ahí basta con que el número siga estando.
          if (id.startsWith('vial-estructura')) faltan.push(...antes.numeros.filter((n) => !actual.numeros.some((x) => redondeado(x, n))));
          else for (const n of antes.numeros || []) { let k = quedan.indexOf(n); if (k < 0) k = quedan.findIndex((x) => redondeado(x, n)); if (k < 0) faltan.push(n); else quedan.splice(k, 1); }
          if (faltan.length) falla(id, `ya no aparecen ${faltan.length} números de las tablas: ${faltan.slice(0, 6).join(' ')}`);
        } else if (!memoria) {
          const faltan = (antes?.lamina || []).filter((n) => !actual.lamina.some((x) => redondeado(x, n)));
          if (faltan.length) falla(id, `la lámina ya no muestra ${faltan.length} valores: ${faltan.slice(0, 8).join(' ')}`);
          if (LAMINAS[app]) for (const m of [...await hoja.evaluate(revisarLamina, [CON_ACERO.test(id), CON_PLANILLA.test(id)]), ...await hoja.evaluate(revisarSvg)]) falla(id, m);
        }
        // El redondeo de las memorias anteriores se corrige con el desarrollo numérico; por ahora se exige en los documentos nuevos.
        if (memoria) for (const m of await hoja.evaluate(revisarMemoria, COMPARATIVAS.includes(`${app}-${o.id}`))) if (!/^números sin redondear/.test(m) || NUEVOS.includes(id) || id in MINIMOS) falla(id, m);
        for (const m of [...revisarDecimales(await hoja.evaluate(leerTextos)), ...await hoja.evaluate(ocultos)]) falla(id, m);
        if (memoria) {
          const { titulos, pasos, calculados, entradas } = await hoja.evaluate(leerDesarrollo);
          if (id in MINIMOS || pasos.length) {
            const k = titulos.findIndex((x) => /Desarrollo numérico$/.test(x));
            if (k < 1 || !/Método y ecuaciones$/.test(titulos[k - 1])) falla(id, 'falta «Desarrollo numérico» después de «Método y ecuaciones»');
            for (const m of [...circulares(pasos), ...revisarDesarrollo(id, pasos, calculados, entradas)]) falla(id, m);
          }
        }
        if (memoria) for (const m of await hoja.evaluate(revisarSvg)) falla(id, m);
      }
      await p.locator('[role=button]:visible').filter({ hasText: 'Inicio' }).first().click(); await p.waitForTimeout(200);
    }
    if (!crear) for (const id of new Set([...Object.keys(ref), ...NUEVOS])) if (id.startsWith(`${app}-`) && !vistos.has(id)) falla(id, 'el documento ya no se puede abrir');
    await p.context().close();
  }
  await nav.close(); servidor.close();
  if (crear) fs.writeFileSync(REF, JSON.stringify(ref) + '\n');
  const lista = [...fallas];
  for (const m of lista.slice(0, 250)) console.log('FALLA', m);
  if (lista.length > 250) console.log(`… y ${lista.length - 250} más`);
  console.log(`${total} documentos · ${lista.length} fallas`);
  process.exit(lista.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
