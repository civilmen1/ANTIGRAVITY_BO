const { esc } = require('./controlDocumento');

const TINTA = '#0E1B26';
const PAPEL = '#F6F8F7';
const ZONA = { x: 18, y: 40, w: 262, h: 150 };
const ORIGEN_VISTAS = [ZONA.x + ZONA.w / 2, ZONA.y + (ZONA.h + 36) / 2];
const PASO_NOTAS = 3.5;
const ALTURA_NOTAS = 2.0;
const ESCALAS = [1, 2, 5, 10, 20, 25, 50, 75, 100, 125, 200, 250, 500, 750, 1000, 1250, 2000, 2500, 5000, 10000, 20000];

function elegirEscala(minimo) {
  return ESCALAS.find((escala) => escala >= minimo) ?? ESCALAS.at(-1);
}

function textoEscala(escala) {
  if (escala === 'S/E') return escala;
  if (typeof escala === 'number') return `1:${escala}`;
  return `H 1:${escala.escalaH} · V 1:${escala.escalaV}`;
}

function alturasFila([nombre, valor, destacado]) {
  const ajustar = (texto, ancho) => Math.max(2, Math.min(2.6, ancho / (0.9 * String(texto).length)));
  return [ajustar(nombre, 62), ajustar(valor, nombre === 'Motivo' ? 91 : destacado ? 45 : 47)];
}

function cuadroRevisiones(revisiones, x, base, ampliado = false) {
  const filas = [['REV.', 'FECHA', 'DESCRIPCIÓN'], ...revisiones.slice(-3).reverse()
    .map(({ rev, fecha, motivo }) => [rev, fecha || '—', Array.from(motivo).slice(0, 60).join('')])];
  const paso = ampliado ? 4.2 : 3.8;
  const y = base - filas.length * paso;
  const derecha = x + 180;
  const columnas = [x, x + 16, x + 47];
  const lineas = [
    [[x, base], [x, y], [derecha, y], [derecha, base]],
    ...columnas.slice(1).map((columna) => [[columna, y], [columna, base]]),
    ...filas.slice(1).map((_, i) => [[x, y + (i + 1) * paso], [derecha, y + (i + 1) * paso]]),
  ];
  const textos = filas.flatMap((fila, i) => fila.map((valor, j) => ({
    p: [columnas[j] + 3, y + i * paso + (ampliado ? 3.2 : 2.8)], valor,
  })));
  return { lineas, textos };
}

// Coordenadas de papel compartidas por SVG y espacio de presentación DXF.
function componerLamina(datos, dibujar, csv) {
  const textos = [], lineas = [
    [[16, 32], [280, 32]], [[16, 236], [404, 236]],
  ];
  const texto = (x, y, valor, alineacion = 0, h = 2.5) => textos.push({ p: [x, y], valor, alineacion, h });
  if (!datos.cajetin.elaborado?.trim()) lineas.push([[271, 283], [326, 283]]);
  const proyecto = datos.cajetin.proyecto?.trim();
  const predeterminados = ['Canal de riego', 'CANAL DE RIEGO', 'OBRA HIDRÁULICA', 'Vigas', 'Losas', 'Columnas', 'Cimentaciones', 'Contención y taludes',
    'Drenaje vial', 'Pavimentos', 'Sistema de agua potable', 'Sistema de drenaje pluvial',
    'Sistema de alcantarillado sanitario'];
  if (!proyecto || predeterminados.includes(proyecto)) datos.cajetin.proyecto = 'Sin nombre de proyecto';
  if (csv) {
    const filas = csv.trim().split(/\r?\n/).slice(1).map(f => f.split(','));
    let y = 42 + datos.filas.length * 6.2;
    texto(292, y, 'PLANILLA DE ACEROS', 0, 3.5);
    filas.unshift(['Posición', 'Ø (mm)', 'Cant.', 'L (m)', 'Peso (kg)']);
    texto(292, y + filas.length * 6 + 7, 'Longitudes rectas, sin ganchos, empalmes ni anclajes.');
    filas.forEach((fila, i) => {
      y += 6;
      if (i && fila[0] !== 'Total') fila[0] = 'P' + i + ' · ' + fila[0];
      fila.forEach((valor, j) => {
        if (valor) texto([292, 349, 364, 382, 404][j], y, valor, j ? 2 : 0);
      });
      lineas.push([[290, y + 2], [406, y + 2]]);
    });
  }
  const vistas = datos.grupos.filter(v => !v.sinTitulo);
  const cima = Math.max(...vistas.map(v => v.rotulos[0].p[1]));
  for (const v of datos.grupos) {
    if (v.sinTitulo) {
      v.rotulos.forEach(t => { t.h = 2.5; });
      continue;
    }
    const titulo = v.rotulos[0];
    const delta = cima - titulo.p[1];
    if (!v.ventana && !v.tabla && delta > 0 && delta <= 16) {
      titulo.p[1] += delta;
      v.centro = [v.centro[0], v.centro[1] + delta / 2];
      v.alto += delta;
    }
    v.rotulos.forEach((t, i) => { t.h = i ? 2.5 : 3.5; });
    const [cx, cy] = v.rotulos[0].p;
    const x = ORIGEN_VISTAS[0] + cx, y = ORIGEN_VISTAS[1] - cy + 1.7;
    const mitad = Math.min(v.ancho / 2 - 4, 8 + titulo.valor.length * 1.5);
    lineas.push([[x - mitad, y], [x + mitad, y]]);
  }
  const figura = P => datos.grupos.map(v => {
    const svg = dibujar(v, P);
    return v.tabla ? svg : `<g data-vista="${esc(v.sinTitulo || v.rotulos[0].valor)}">${svg}</g>`;
  }).join('');
  return { ...datos, figura, complemento: { textos, lineas } };
}

function laminaA3Html({ vinietas = false, alturaFila = 2.5, complemento, titulo, subtitulo, figura, filas, notas, cajetin, escala }) {
  const W = 420, Hh = 297, m = 10;
  const zona = ZONA;
  const alturaTexto = normal => complemento ? 2.5 : normal;
  const alturaCuadro = complemento ? 3.5 : 3;
  const P = (x, y) => [ORIGEN_VISTAS[0] + x, ORIGEN_VISTAS[1] - y];

  const tabla = filas.slice(0, 14).map(([a, v, destacado], i) => {
    const yy = m + 26 + i * 6.2;
    const [h, valor] = complemento ? [alturaFila, alturaFila] : alturasFila([a, v, destacado]);
    return `<text x="${W - m - 118}" y="${yy}" font-size="${h}"${destacado ? ' font-weight="700"' : ''}>${esc(a)}</text><text x="${W - m - 6}" y="${yy}" font-size="${valor}" text-anchor="end" font-weight="700">${esc(v)}</text><line x1="${W - m - 120}" y1="${yy + 1.8}" x2="${W - m - 4}" y2="${yy + 1.8}" stroke="${TINTA}" stroke-width="0.35"/>`;
  }).join('');

  const lineas = lineasNotas(notas, complemento ? 2.5 : ALTURA_NOTAS, vinietas);
  const notasSvg = lineas.map((t, i) =>
    `<text x="${m + 6}" y="${Hh - m - 40 + i * PASO_NOTAS}" font-size="${alturaTexto(ALTURA_NOTAS)}">${esc(t)}</text>`).join('');

  const fecha = cajetin.fecha || new Date().toLocaleDateString('es-BO');
  const cx = W - m - 180, cy = Hh - m - 34;
  const cuadro = cuadroRevisiones(cajetin.revisiones, cx, cy, complemento);
  const revisionesSvg = cuadro.lineas.map((puntos) =>
    `<polyline points="${puntos.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${TINTA}" stroke-width="0.35"/>`).join('')
    + cuadro.textos.map(({ p: [x, y], valor }) =>
      `<text x="${x}" y="${y}" font-size="${alturaTexto(2)}">${esc(valor)}</text>`).join('');
  const bloque = `
    <rect x="${cx}" y="${cy}" width="180" height="34" fill="#fff" stroke="${TINTA}" stroke-width="0.35"/>
    <rect x="${cx}" y="${cy}" width="38" height="34" fill="${TINTA}"/>
    <text x="${cx + 19}" y="${cy + 16}" font-size="${complemento ? 7 : 8}" fill="${PAPEL}" text-anchor="middle" font-weight="900">FRAVA</text>
    <text x="${cx + 19}" y="${cy + 23}" font-size="${alturaTexto(2.3)}" fill="${PAPEL}" text-anchor="middle">HOJA ${cajetin.hoja} DE ${cajetin.hojas}</text>
    <text x="${cx + 19}" y="${cy + 30}" font-size="${alturaTexto(2)}" fill="${PAPEL}" text-anchor="middle">FRAVA Canal v${esc(cajetin.version)}</text>
    <line x1="${cx + 38}" y1="${cy + 17}" x2="${cx + 180}" y2="${cy + 17}" stroke="${TINTA}" stroke-width="0.35"/>
    <line x1="${cx + 100}" y1="${cy + 17}" x2="${cx + 100}" y2="${cy + 34}" stroke="${TINTA}" stroke-width="0.35"/>
    <line x1="${cx + 140}" y1="${cy + 17}" x2="${cx + 140}" y2="${cy + 34}" stroke="${TINTA}" stroke-width="0.35"/>
    <text x="${cx + 41}" y="${cy + 6}" font-size="${alturaTexto(2.2)}">PROYECTO</text>
    <text x="${cx + 41}" y="${cy + 11.5}" font-size="${alturaTexto(3.4)}" font-weight="700">${esc((cajetin.proyecto || '').toUpperCase().slice(0, 60))}</text>
    <text x="${cx + 41}" y="${cy + 15.5}" font-size="${alturaTexto(2.4)}">${esc(cajetin.contenido)}</text>
    <text x="${cx + 41}" y="${cy + 21.5}" font-size="${alturaTexto(2.2)}">ELABORADO</text>
    <text x="${cx + 41}" y="${cy + 28}" font-size="${alturaTexto(2.8)}">${esc((cajetin.elaborado || '').slice(0, 34))}</text>
    <text x="${cx + 103}" y="${cy + 21.5}" font-size="${alturaTexto(2.2)}">ESCALA</text>
    <text x="${cx + 103}" y="${cy + 29}" font-size="${complemento ? 2.5 : typeof escala === 'object' ? Math.max(2, Math.min(2.6, 55 / textoEscala(escala).length)) : 4.2}" font-weight="700">${esc(textoEscala(escala))}</text>
    <text x="${cx + 143}" y="${cy + 21.5}" font-size="${alturaTexto(2.2)}">LÁMINA · FECHA</text>
    <text x="${cx + 143}" y="${cy + 26.5}" font-size="${alturaTexto(3.6)}" font-weight="700">${esc(cajetin.lamina)} · REV. ${cajetin.revision}</text>
    <text x="${cx + 143}" y="${cy + 31.5}" font-size="${alturaTexto(2.4)}">${esc(fecha)}</text>`;

  const extra = !complemento ? '' : complemento.lineas.map(([[x, y], [u, z]]) =>
      `<line x1="${x}" y1="${y}" x2="${u}" y2="${z}" stroke="${TINTA}" stroke-width=".18"/>`).join('')
      + complemento.textos.map(({ p: [x, y], valor, alineacion, h }) =>
        `<text x="${x}" y="${y}" font-size="${h}" text-anchor="${alineacion ? 'end' : 'start'}">${esc(valor)}</text>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${Hh}mm" viewBox="0 0 ${W} ${Hh}" font-family="Liberation Sans, Arial, sans-serif">
    <rect x="${m}" y="${m}" width="${W - 2 * m}" height="${Hh - 2 * m}" fill="none" stroke="${TINTA}" stroke-width="0.7"/>
    <text x="${zona.x}" y="${m + 12}" font-size="${complemento ? 5 : 3.5}">${esc(titulo)}</text>
    <text x="${zona.x}" y="${m + 18}" font-size="${alturaTexto(2.8)}">${esc(subtitulo)}</text>
    <text x="${W - m - 118}" y="${m + 16}" font-size="${alturaCuadro}" font-weight="700">CUADRO DE DATOS HIDRÁULICOS</text>
    ${tabla}
    ${figura(P)}
    <text x="${m + 6}" y="${Hh - m - 46}" font-size="${alturaCuadro}" font-weight="700">NOTAS</text>
    ${notasSvg}
    ${bloque}
    ${revisionesSvg}
    ${extra}
  </svg>`;
  return {
    escala,
    html: `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A3 landscape;margin:0}html,body{margin:0;padding:0}svg{display:block}</style></head><body>${svg}</body></html>`,
  };
}

function lineasNotas(notas, altura = 2.5, vinietas = false) {
  // Desde x=16 hasta las revisiones en x=230, con 4 mm de resguardo.
  // El DXF expresa la altura de mayúsculas y el SVG el cuerpo de la fuente.
  const ancho = texto => Array.from(texto).reduce((mm, c) =>
    mm + (/[ilI.,:;!| ']/.test(c) ? .95 : /[MWmw@%]/.test(c) ? 3.1 : /[A-ZÁÉÍÓÚÑ]/.test(c) ? 2.5 : 2), 0);

  const filas = notas.flatMap((nota, i) => {
    const lineas = [vinietas ? '-' : `${i + 1}.`];
    for (const palabra of nota.split(/ +/)) {
      const ultimo = lineas.at(-1);
      const candidata = `${ultimo} ${palabra}`;
      if (candidata.length <= 145 && ancho(candidata) * altura / 2.5 <= 210) lineas[lineas.length - 1] = candidata;
      else lineas.push(palabra);
    }
    return lineas;
  });
  // En notas extensas se pueden compartir renglones sin reducir el cuerpo.
  for (let i = 1; filas.length > 11 && i < filas.length; i++) {
    const juntas = filas[i - 1] + '    ' + filas[i];
    if (ancho(juntas) * altura / 2.5 <= 210) filas.splice(i - 1, 2, juntas);
  }
  return filas;
}

module.exports = { componerLamina, laminaA3Html, ESCALAS, ZONA, elegirEscala, textoEscala, lineasNotas, ORIGEN_VISTAS, PASO_NOTAS, ALTURA_NOTAS, alturasFila, cuadroRevisiones };
