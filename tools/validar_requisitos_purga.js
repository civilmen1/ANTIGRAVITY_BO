#!/usr/bin/env node
// Requisitos de la lectura codex/lecturas/181-camaras-purga.md que la tarea 183 agrega a Agua.
const raiz = __dirname + '/../apps/frava-agua/src/calc/';
const { calcularCamarasPurga } = require(raiz + 'camarasPurga');
const { calcularAduccion } = require(raiz + 'aduccion');
let fallas = 0;
const exige = (ok, t) => { if (!ok) { fallas++; console.log('FALLA ' + t); } };
const lodos = (x) => calcularCamarasPurga({ tipo: 'lodos', D: 0.15, presionEstatica: 60, L1: 200, dz1: 20, L2: 200, dz2: 20, ...x });
const avisa = (r, re) => r.avisos.some((a) => re.test(a));

// Desagüe con D = 100 mm: el mismo diámetro que en la aducción.
exige(Math.abs(lodos({ D: 0.1 }).d - 0.1) < 1e-9, 'D = 100 mm: el desagüe debe conservar D');
exige(lodos({ D: 0.1016 }).d < 0.09, 'D = 101.6 mm: el desagüe sigue siendo reducido');

// Recubrimiento.
exige(avisa(lodos({ recubrimiento: 0.2 }), /6\.5\.1/), 'recubrimiento de 0.20 m sin aviso de NB 689, 6.5.1');
exige(!avisa(lodos({ recubrimiento: 0.6 }), /6\.5\.1/), 'aviso de recubrimiento con 0.60 m');

// Válvulas de corte: empuje y paso lateral.
const corte = (D, presionEstatica) => lodos({ D, presionEstatica, L1: 9000, dz1: 30, L2: 9000, dz2: 30 });
for (const [D, p] of [[0.3, 90], [0.1, 40]]) {
  const r = corte(D, p);
  if (!r.distanciasCorte) { exige(false, `el caso D = ${D} debe proponer válvulas de corte`); continue; }
  const espera = r.distanciasCorte.map((x) => 9.81 * (p - 30 * x / 9000) * Math.PI * D * D / 4);
  exige(r.empujeCorte?.length === 2 && espera.every((e, i) => Math.abs(e - r.empujeCorte[i]) < 1e-6 * e), `D = ${D}: empujeCorte debe ser ${espera.map((e) => e.toFixed(2))} kN y es ${r.empujeCorte}`);
  exige(avisa(r, /5\.2\.2 \(14\)/) === espera.some((e) => e > 20), `D = ${D}: el aviso de paso lateral no corresponde al empuje`);
  exige([...r.avisos, ...r.notas].some((a) => /ascendente/.test(a)), `D = ${D}: falta preferir tramos ascendentes`);
}

// Quiebres de pendiente que no son puntos altos: se listan, no se agregan ventosas.
const base = { inicial: 100, llegada: 40, residual: 5, Q: 0.005, D: 0.1, material: 'pvc', recubrimiento: 0.6 };
const linea = (perfil) => calcularAduccion({ ...base, perfil });
const quiebre = linea([[0, 99], [500, 95], [600, 60], [1200, 40]]);
const recta = linea([[0, 99], [600, 69], [1200, 39]]);
exige(quiebre.ok && recta.ok, 'los perfiles de prueba deben calcularse: ' + [...quiebre.errores, ...recta.errores].join(' '));
exige(quiebre.quiebres?.length === 1 && quiebre.quiebres[0].x === 500, 'el quiebre de la progresiva 500 debe estar en «quiebres»');
exige(Math.abs((quiebre.quiebres?.[0]?.antes ?? 0) + 0.8) < 1e-6 && Math.abs((quiebre.quiebres?.[0]?.despues ?? 0) + 35) < 1e-6, 'pendientes del quiebre: -0.8 % y -35 %');
exige(avisa(quiebre, /2\.4\.5\.3 \(1\)/), 'falta el aviso de ventosa en cambios de pendiente');
exige(recta.quiebres?.length === 0 && !avisa(recta, /2\.4\.5\.3 \(1\)/), 'una línea recta no tiene quiebres');
exige(quiebre.valvulasAire?.length === 0, 'el quiebre no debe agregar una ventosa por sí solo');
console.log(fallas + ' fallas'); process.exitCode = fallas ? 1 : 0;
