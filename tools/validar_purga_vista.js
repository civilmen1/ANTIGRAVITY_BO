// Validador de Claude: la vista previa de las cámaras de purga se lee en un teléfono de 360 px sin ampliar.
// Mide cada texto ya dibujado en el tamaño real del panel (304 × 207 px): alto de letra, solapes y recortes.
const path = require('path');
const RAIZ = path.join(__dirname, '..');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(RAIZ, 'web')] }));
const { calcularCamarasPurga } = require(RAIZ + '/apps/frava-agua/src/calc/camarasPurga');
const { vistasAgua } = require(RAIZ + '/apps/frava-agua/src/draw/vistasAgua');
const { mapasAgua, casoAgua } = require(RAIZ + '/apps/frava-agua/src/draw/mapasAgua');
const ANCHO = 304, ALTO = 207, LETRA = 8.5;

const base = { D: 0.1524, De: 0.16, recubrimiento: 1.12, presionEstatica: 35 };
const CASOS = {
  lodos: { ...base, tipo: 'lodos', L1: 500, dz1: 30, L2: 400, dz2: 24 },
  'lodos grande': { ...base, D: 0.3, De: 0.315, recubrimiento: 2, tipo: 'lodos', L1: 800, dz1: 40, L2: 600, dz2: 35 },
  aire: { ...base, tipo: 'aire' },
};
const TEXTOS = { planta: [/Interior/, /Exterior/, /Boca/], perfil: [/Interior/, /Recubrimiento/, /Ventilaci/, /Eje/] };
let fallas = 0;
const falla = (m) => { fallas += 1; console.log('FALLA', m); };

(async () => {
  const navegador = await chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 360, height: 740 } });
  for (const [caso, d] of Object.entries(CASOS)) {
    const r = calcularCamarasPurga(d);
    if (!r.ok) { falla(`${caso}: el motor no calcula: ${(r.errores || []).join(' ')}`); continue; }
    for (const id of ['planta', 'perfil']) {
      const vista = vistasAgua('camarasPurga', r, {}).find((v) => v.id === id).generar();
      const xml = typeof vista === 'string' ? vista : vista.xml;
      await pagina.setContent(`<body style="margin:0;font-family:Arial"><div style="width:${ANCHO}px;height:${ALTO}px">${xml}</div>`);
      const { textos, marco } = await pagina.evaluate(() => {
        const svg = document.querySelector('svg'); svg.style.cssText = 'width:100%;height:100%;display:block';
        const caja = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
        return { marco: caja(svg), textos: [...svg.querySelectorAll('text')].map((t) => {
          const m = t.getScreenCTM();
          return { t: t.textContent, alto: parseFloat(getComputedStyle(t).fontSize) * Math.hypot(m.a, m.b), c: caja(t) };
        }) };
      });
      const nombre = `${caso} · ${id}`;
      for (const t of textos) {
        if (t.alto < LETRA) falla(`${nombre}: «${t.t}» mide ${t.alto.toFixed(1)} px (mínimo ${LETRA})`);
        if (t.c[0] < marco[0] - 1 || t.c[1] < marco[1] - 1 || t.c[2] > marco[2] + 1 || t.c[3] > marco[3] + 1) falla(`${nombre}: «${t.t}» sale del dibujo`);
      }
      textos.forEach((a, i) => textos.slice(i + 1).forEach((b) => {
        const x = Math.min(a.c[2], b.c[2]) - Math.max(a.c[0], b.c[0]), y = Math.min(a.c[3], b.c[3]) - Math.max(a.c[1], b.c[1]);
        if (x > 1.5 && y > 2.5) falla(`${nombre}: se enciman «${a.t}» y «${b.t}»`);
      }));
      if (textos.some((t) => /\d,\d/.test(t.t)) && textos.some((t) => /\d\.\d/.test(t.t))) falla(`${nombre}: mezcla coma y punto decimal`);
      for (const re of TEXTOS[id]) if (!textos.some((t) => re.test(t.t) && /\d/.test(t.t))) falla(`${nombre}: falta la cota ${re.source} con su valor`);
    }
    if (caso.startsWith('lodos')) for (const m of mapasAgua('camarasPurga', casoAgua(r))) {
      const celdas = m.valores.flat();
      const llenas = celdas.filter(Number.isFinite).length / celdas.length;
      if (llenas < 0.9) falla(`${caso} · mapa ${m.id}: solo ${(100 * llenas).toFixed(0)} % de la malla tiene valor`);
    }
  }
  await navegador.close();
  console.log(`${fallas} fallas`);
  process.exit(fallas ? 1 : 0);
})();
