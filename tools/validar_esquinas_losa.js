#!/usr/bin/env node
// Documentos del refuerzo de esquina de la losa sobre vigas o muros (tarea 213, codex/fuentes/losa-esquinas.md; NSR-10 C.13.3.6).
// Los números los comprueba apps/frava-losa/tools/validar_losa.py; la lámina y la planilla, validar_planos_losa.py; el acero por m², validar_costos_losa.py.
const app = __dirname + '/../apps/frava-losa/src/';
let fallas = 0; const exige = (ok, t) => { if (!ok) { fallas++; console.log('FALLA ' + t); } };
try {
  const { calcular, inicial } = require(app + 'ui/datos'), { memoriaPanelHtml } = require(app + 'draw/memoriaPanel'), { armadoLosa, acerosLosaCsv } = require(app + 'draw/acerosLosa'), { planoLosaDxf, planoLosaHtml } = require(app + 'draw/planosLosa');
  const texto = (h) => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '|').replace(/\|[\s|]*/g, '|'), n2 = (v) => String(+v.toFixed(2)).replace('.', '\\.');
  const nombres = { superiorA: 'Esquina superior corta', superiorB: 'Esquina superior larga', inferiorA: 'Esquina inferior corta', inferiorB: 'Esquina inferior larga' };
  const esquinas = { 1: 4, 4: 1, 6: 2, 7: 2 };
  let conAdicional = 0;
  for (const [caso, mas] of [[1, {}], [1, { h: 160 }], [1, { la: 3, lb: 6, cargaViva: 9, h: 170 }], [2, {}], [3, {}], [4, {}], [4, { la: 3, lb: 6, cargaViva: 10 }], [5, {}], [6, { cargaViva: 9, diametro: 12 }], [7, { la: 5, lb: 5 }], [7, { la: 5, lb: 5, cargaViva: 14 }], [8, {}], [9, {}]]) {
    const t = `caso ${caso} ${JSON.stringify(mas)}`, c = calcular('panel', { ...inicial.panel, caso, ...mas }), r = c.resultado, e = r.esquinas;
    const m = texto(memoriaPanelHtml(c.entrada, r)), M = armadoLosa(c, 1), dxf = planoLosaDxf(M, {}), html = planoLosaHtml(M, {}), csv = acerosLosaCsv(M);
    exige(!/NaN|undefined/.test(m + dxf + html + csv), t + ': hay valores vacíos en los documentos');
    if (!esquinas[caso]) {
      exige(e === null, t + ': esquinas debe ser null');
      exige(!/esquina/i.test(m.replace(/desde las esquinas del panel/g, '')) && !/esquina/i.test(csv + html), t + ': no tiene esquinas exteriores y los documentos las nombran');
      continue;
    }
    exige(e && e.cuales.length === esquinas[caso], t + ': número de esquinas'); if (!e) continue;
    for (const cita of ['C.13.3.6', 'C.13.3.6.1', 'C.13.3.6.3', 'C.13.3.6.4', 'p. 264']) exige(m.includes(cita), `${t}: la memoria no trae ${cita}`);
    exige(new RegExp('Momento de esquina[^|]*\\|' + n2(e.M) + '(0|\\.00)?\\|').test(m), `${t}: falta «Momento de esquina» con ${n2(e.M)}`);
    exige(new RegExp('Lado del refuerzo de esquina[^|]*\\|' + n2(e.lado) + '(0|\\.00)?\\|').test(m), `${t}: falta «Lado del refuerzo de esquina» con ${n2(e.lado)}`);
    const filas = csv.split('\n').map((f) => f.split(','));
    for (const [k, nombre] of Object.entries(nombres)) {
      const f = e[k], rotulo = `${nombre}: Ø${c.entrada.diametro} c/${f.s / 10} cm`, fila = filas.find((x) => x[0] === nombre);
      exige(new RegExp(nombre + '[^|]*(\\|[^|]*){1,3}' + n2(e.M)).test(m), `${t}: el control «${nombre}» no trae la demanda ${n2(e.M)}`);
      exige(!!fila === !!f.s, `${t}: la planilla ${f.s ? 'no trae' : 'no debe traer'} «${nombre}»`);
      for (const [z, w] of [['el DXF', dxf], ['la lámina', html]]) exige(w.includes(rotulo) === !!f.s, `${t}: ${z} ${f.s ? 'no trae' : 'no debe traer'} «${rotulo}»`);
      if (k.startsWith('inferior') && f.s) conAdicional++;
    }
  }
  exige(conAdicional > 0, 'ningún caso de prueba necesita acero adicional abajo');
  const ini = calcular('panel', { ...inicial.panel }); exige(ini.ok && ini.resultado.esquinas === null && ini.resultado.cumple, 'la pantalla inicial no cambia');
} catch (e) { exige(false, 'documentos con esquinas: ' + e.message.split('\n')[0]); }
console.log(fallas + ' fallas');
process.exit(fallas ? 1 : 0);
