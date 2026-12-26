const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoViga, nombreSeccion } = require('./documentoViga');

const estados = { cumple: 'Cumple', 'no admisible': 'No admisible', 'sin solución': 'Sin solución' };

const alternativas = documentoViga({
  tipo: 'alternativas',
  metodo: [
    "C.1.1.1 (p. 13). Con f'c < 17 MPa, material no admisible como hormigón estructural.",
    'C.9.2. Se suma γ·bw·h a wD con dimensiones en metros. wu = máx(1.4D, 1.2D + 1.6L). Con luz ℓ, Mu = wu·ℓ²/8 y Vu = wu·ℓ/2 en apoyo simple. En voladizo Mu = wu·ℓ²/2 y Vu = wu·ℓ.',
    'Desde la altura de la tabla C.9.5(a) se prueba cada diámetro en orden, con hasta dos capas. Se exige φMn ≥ Mu (C.10.2), εt ≥ 0.004, acero mínimo y separación por fisuración (C.10.5 y C.10.6).',
    'C.11-3 y C.11.4.7.9. Con F = mín(√f’c, 8.3)·bw·d en N, Vu/0.75 − 0.17F ≤ 0.66F. C.9.5 (pp. 140–146). Flecha por Branson con límites de carga viva y total de la tabla C.9.5(b).',
    'Por metro de viga, volumen = bw·h y masa de acero longitudinal = 7850·As, con áreas en m².',
  ],
  columnas: ['Hormigón', 'Sección', 'bw (mm)', 'h (mm)', 'Armadura', 'Mu (kN·m)', 'φMn (kN·m)',
    'Flecha total (mm)', 'Hormigón por metro (m³/m)', 'Acero por metro (kg/m)', 'Estado'],
  filas: (r, d) => r.filas.map(f => {
    const sec = d.secciones[f.seccion];
    return [f.hormigon, nombreSeccion(sec, f.seccion), num(sec.b ?? sec.bw, 0), num(f.h, 0),
      f.barras ? f.barras.filter(Boolean).join(' + ') + ' ϕ ' + f.diametro : '—',
      num(f.Mu, 1), num(f.phiMn, 1), num(f.flechaTotal, 2), num(f.volumen), num(f.acero, 1), estados[f.estado]];
  }),
  verificaciones: (d, r) => Object.entries(estados).map(([clave, texto]) =>
    [texto, r.filas.filter(f => f.estado === clave).length]),
});

module.exports = { alternativas, memoriaAlternativasHtml: alternativas.html };
