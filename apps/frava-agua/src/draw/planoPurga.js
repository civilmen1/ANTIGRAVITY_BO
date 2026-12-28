const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { grupo, seccionRayada, dibujarIsometria, dimension, render } = require('./planosAgua');
const { modeloPurga } = require('./modeloPurga');
const { circulo } = require('./vista3dAgua');
const { formatoBO: f } = require('./perfilAduccion');

const fino = 'C-ANNO-DIMS', tubo = 'C-CANL-AGUA';
const mm = x => f(x*1000,1)+' mm';
const m = x => f(x)+' m';

function rotura(v,x,h,dy,vertical = false) {
  const punto = (a,j) => vertical ? [x+j,h+a] : [x+a,h+j];
  const zig = [[0,-dy],[0,-1],[-1.5,0],[1.5,1],[0,2],[0,dy]];
  const borde = zig.map(([a,j]) => punto(a,j));
  const lado = zig.map(([a,j]) => punto(a+1.2,j));
  v.linea([...borde,...lado.slice().reverse()],fino,undefined,'#FFFFFF');
  v.linea(borde,fino);
  v.linea(lado,fino);
}

function planoPurga(r, meta, vista) {
  const { entrada: e, Hint: H, ejePiso: z, d } = r;
  const aire = r.tipo === 'aire', terreno = r.terreno - r.piso;
  const boca = e.cotaSalida - r.piso;
  const inferior = Math.min(-e.eLosa-e.ePobre, aire ? 0 : boca-d/2-.08);
  // En pantalla reservar altura para la cámara y mantener la cota real del tubo.
  const punta = terreno + r.ventilacion;
  const tope = vista === 'corte' ? Math.min(punta, Math.max(terreno,H+e.eTapa) + .35*r.exterior) : punta;
  const superior = Math.max(tope, H+e.eTapa) + .035;
  // Espacio útil en papel después de reservar los márgenes de anotación.
  const escala = elegirEscala(1000*Math.max((superior-inferior)/162,
    r.exterior/70, (r.exterior+2*e.vuelo)/88));
  const factor = vista === 'planta' ? r.exterior/78
    : vista === 'corte' ? (superior-inferior)/96 : escala/1000;
  const k = 1/factor;
  const planta = grupo([-73,40],factor,'PLANTA',116);
  const corte = grupo([63,0],factor,'CORTE A-A',196);
  const iso = grupo([197,-37],factor,'3D sin escala',132);
  const cuadro = grupo([-73,-60],factor,'CUADRO DE ACCESORIOS',84);
  const vistas = [planta,iso,corte,cuadro];
  corte.ancho = 150;
  cuadro.tabla = true;
  const s = r.exterior*k/2, b = r.B*k/2, u = .3*k;
  const largo = Math.min(e.longitudDescarga, .32, vista ? Infinity : (68-s)/k-.42);
  const cx = aire ? 0 : -11, X = x => cx+x*k;
  const Y = h => (h-(superior+inferior)/2)*k-1;
  const visible = v => !vista || v === (vista === 'planta' ? planta : corte);
  const posiciones = new Map();
  let ejeVentilacion;
  const caras = modeloPurga(r, (parte, p, c, material) => {
    const plantaPts = p.map(([x,y]) => [X(x),y*k]);
    const ventila = parte === 'Ventilación' || parte === 'Sombrerete';
    const cortePts = c.map(([x,h]) => [x*k,Y(ventila && h >= punta && tope < punta ? tope+(h-punta) : h)]);
    if (parte === 'Ventilación') ejeVentilacion = (cortePts[0][0]+cortePts[2][0])/2;
    const centro = pts => [0,1].map(j => pts.reduce((t,a) => t+a[j],0)/pts.length);
    if (!posiciones.has(parte)) posiciones.set(parte,[centro(plantaPts), centro(cortePts)]);
    const obra = ['Losa','Base','Muro lateral','Muro frontal','Cubierta','Cabezal'].includes(parte);
    function contorno(v, pts) {
      const borde = [...pts,pts[0]];
      if (parte === 'Tapa sanitaria' && v === planta) return v.linea(borde,fino,[2,1]);
      if (obra && v === corte) {
        const pobre = parte === 'Base';
        return seccionRayada(v,pts,'C-CANL-SECT',pobre ? '#E2DACE' : '#CED4D9',
          pobre ? 1.5 : 3,pobre ? 'C-CANL-JNTA' : 'C-CANL-HTCH');
      }
      if (!obra) v.linea(pts,tubo,undefined,material.relleno);
      v.linea(borde,obra ? 'C-CANL-SECT' : tubo);
    }
    if (vista !== 'corte' && !['Base','Losa','Cubierta'].includes(parte)) contorno(planta,plantaPts);
    // Las dos franjas transversales de cubierta quedan fuera del plano de corte.
    if (vista !== 'planta' && parte !== 'Muro frontal' && (parte !== 'Cubierta' || p[0][1]*p[2][1] < 0)) contorno(corte,cortePts);
  },largo,!vista);
  if (!vista) dibujarIsometria(iso,caras);
  for (const trazo of iso.trazos) for (const p of trazo.puntos) {
    for (const i of [0,1]) p[i] = iso.centro[i] + (p[i]-iso.centro[i])*1.25;
  }

  const izq = -s, der = s, fin = der+largo*k;
  const piso = Y(0), eje = Y(z), t = Y(terreno);
  if (vista === 'planta') {
    // Dejar las cotas fuera de los extremos de la aducción transversal.
    const y = s + (aire ? 0 : .22*k) + 6;
    for (const x of [cx-b,cx+b]) planta.linea([[x,s],[x,y+1]],fino);
    dimension(planta,[cx-b,y],[cx+b,y],'Interior '+m(r.B),false,3);
    for (const x of [cx-u,cx+u]) planta.linea([[x,-u],[x,-y-1]],fino);
    dimension(planta,[cx-u,-y],[cx+u,-y],'Boca '+m(2*u/k),false,-6);
    const x = cx-s-.25*k-5;
    for (const h of [-s,s]) planta.linea([[x-1,h],[cx-s,h]],fino);
    dimension(planta,[-s,x],[s,x],'Exterior '+m(r.exterior),true,-3);
    dimension(planta,[cx+b,y],[cx+s,y],'');
    planta.linea([[cx+s,s],[cx+s,y],[cx+s+26,y]],fino);
    planta.texto(cx+s+12,y+3,'Muro '+m(e.eMuro));
  } else if (!vista) {
    const izquierda = cx-s, derecha = cx+s;
    for (const x of [izquierda,cx-b,cx+b,derecha]) planta.linea([[x,s],[x,s+9]],fino);
    for (const [a,h,t] of [[izquierda,cx-b,m(e.eMuro)],[cx-b,cx+b,'Interior '+m(r.B)],[cx+b,derecha,m(e.eMuro)]])
      dimension(planta,[a,s+6],[h,s+6],t);
    // Separar el texto interior de la aducción transversal.
    if (!aire) planta.rotulos[2].p[0] += 6;
    dimension(planta,[-s,izquierda-8],[s,izquierda-8],'Exterior '+m(r.exterior),true,-2);
    planta.rotulos.at(-1).p[1] += 17;
    for (const y of [-s,s]) planta.linea([[izquierda-9,y],[izquierda,y]],fino);
    for (const x of [cx-u,cx+u]) planta.linea([[x,-u],[x,-s-9]],fino);
    dimension(planta,[cx-u,-s-7],[cx+u,-s-7],'Boca 0.60 m');
    const extremos = [izquierda-15,aire ? derecha+17 : cx+fin+.42*k+4];
    planta.linea(extremos.map(x => [x,0]),fino,[3,1]);
    for (const x of extremos) {
      planta.texto(x,5,'A');
      planta.linea([[x,-3],[x,3],[x-1,1],[x,3],[x+1,1]],fino);
    }
    planta.texto(0,-51,'Esc. 1:'+escala);
  }
  if (vista === 'corte') {
    const margen = Math.max(.25,e.vuelo)*k + 5;
    const x = izq-margen;
    for (const [a,h] of [[x,izq],[der,der+margen]]) corte.linea([[a,t],[h,t]],'C-TOPO-EXST');
    // Cotas horizontales a ambos lados para que incluso los tramos cortos admitan texto.
    for (const [lado, a, h, nombre] of [
      [-1,0,H,'Interior '+m(H)],
      [-1,terreno,tope,'Ventilación '+m(r.ventilacion)],
      [1,z+e.De/2,terreno,'Recubrimiento '+m(e.recubrimiento)],
      [1,0,z,'Eje '+m(z)],
    ]) {
      const u = lado*(s+margen);
      for (const j of [a,h]) corte.linea([[lado*s,Y(j)],[u+lado,Y(j)]],fino);
      dimension(corte,[Y(a),u],[Y(h),u],'',true);
      corte.texto(u+lado*(lado < 0 ? 28.5 : 34.5),Y((a+h)/2)-1.5,nombre);
    }
    if (!aire) {
      const y = Y(inferior)-5;
      for (const u of [der,fin]) corte.linea([[u,Y(inferior)],[u,y-1]],fino);
      dimension(corte,[der,y],[fin,y],'Descarga '+m(e.longitudDescarga),false,-6);
    }
    if (tope < punta) {
      const y = Y((Math.max(terreno,H+e.eTapa)+tope)/2);
      rotura(corte,ejeVentilacion,y,r.diametroVentilacion*k/2+2,true);
    }
  } else if (!vista) {
    corte.texto(0,-95,'Esc. 1:'+escala);
    for (const [x,a,h,n] of [
      [izq-5,0,H,'Interior '+m(H)],
      [izq-12,z+e.De/2,terreno,'Recubrimiento '+m(e.recubrimiento)],
      [izq-5,terreno,terreno+r.ventilacion,'Ventilación '+m(r.ventilacion)],
    ]) {
      for (const y of [Y(a),Y(h)]) corte.linea([[x-1,y],[izq,y]],fino);
      dimension(corte,[Y(a),x],[Y(h),x],n,true,-2);
    }
    for (const [a,h,n,y] of [
      [H,H+e.eTapa,'Tapa '+m(e.eTapa),Y(H+e.eTapa)+5],
      [0,z,'Eje sobre piso '+m(z),piso+4],
      [-e.eLosa,0,'Losa '+m(e.eLosa),piso-4],
      [-e.eLosa-e.ePobre,-e.eLosa,'H. pobre '+m(e.ePobre),Y(-e.eLosa)-5],
    ]) {
      const x = izq-5;
      for (const j of [a,h]) corte.linea([[x-1,Y(j)],[izq,Y(j)]],fino);
      dimension(corte,[Y(a),x],[Y(h),x],'',true);
      corte.linea([[x,Y((a+h)/2)],[izq-10,y-1],[-50,y-1]],fino);
      corte.texto(-59,y,n);
    }
    for (const [a,h] of [[-72,izq],[der,72]]) corte.linea([[a,t],[h,t]],'C-TOPO-EXST');
    function nivel(nombre, altura, x, fila, codo = Math.max(43,x+3)) {
      const y = Y(altura);
      corte.linea([[x,y],[x-1.5,y+2],[x+1.5,y+2],[x,y],[x+Math.sign(codo-x)*2,y],[codo,fila],[72,fila]],fino);
      corte.texto(57,fila+1,nombre+' '+m(r.piso+altura));
    }
    nivel('Terreno',terreno,der+4,t);
    nivel('Eje',z,der+(aire ? 14 : 3),eje+6);
    nivel('Piso',0,der+4,piso);
    if (!aire) {
      nivel('Boca de salida',boca,fin,Y(inferior)-4,42);
      const y = Y(inferior)-11;
      dimension(corte,[der,y],[fin,y],'Descarga '+m(e.longitudDescarga));
      for (const x of [der,fin]) {
        if (x === der) corte.linea([[x,y+5],[x,Y(inferior)-1]],fino);
        corte.linea([[x,y-1],[x,y+.8]],fino);
      }
    }
  }
  if (!aire && largo < e.longitudDescarga) {
    for (const [v,h] of [[planta,0],[corte,Y(boca+e.bajada/2+d/2)]]) {
      if (!visible(v)) continue;
      const x = (der+fin)/2 + (v === planta ? cx : 0);
      const dy = d*k/2+2;
      rotura(v,x,h,dy);
    }
  }
  if (vista) return vista === 'planta' ? planta : corte;

  // Las dos llamadas y la fila comparten índice y pieza del modelo.
  const filas = [
    [aire ? 'Collarín' : 'Tee',aire ? 'Collarín sobre clave' : 'Tee de aducción',mm(e.D),-12.5,9,-14,eje+10],
    aire ? ['Cierre','Válvula de cierre',mm(d),-8,-10,15,eje+9]
      : ['Reducción excéntrica','Reducción excéntrica',mm(e.D)+' a '+mm(d),-4,13,-4,eje+12],
    [aire ? 'Ventosa' : 'Compuerta',aire ? 'Ventosa de doble efecto' : 'Válvula de compuerta',mm(d),14,10,14,eje+21],
    ['Tapa sanitaria','Tapa sanitaria','0.60 × 0.60 m',u+4,u+3,12,Y(H+e.eTapa)+7],
    ['Drenaje','Drenaje',mm(e.drenaje),-19,-b+9,-12,piso+1.5],
    ['Ventilación','Tubo de ventilación',mm(r.diametroVentilacion),-b+3,b+4,0,Y(terreno+r.ventilacion)-6],
    ...(H>1.2 ? [['Peldaño','Peldaños','Cada 0.30 m',10,b-3,9,Y(H)-9]] : []),
    ...(!aire ? [['Salida','Descarga al cabezal',m(e.longitudDescarga),s+5,13,s+13,eje+16],
      ['Protección contra erosión','Protección contra erosión','1 conjunto',s+20,-14,s+34,Y(inferior)+3]] : []),
  ];
  if (!vista) {
    cuadro.texto(-50,29,'N.º');
    cuadro.texto(-14,29,'Accesorio');
    cuadro.texto(34,29,'Dimensión / cantidad');
    cuadro.linea([[-56,27],[56,27]],fino);
  }
  filas.forEach(([parte,nombre,valor,x,y,a,h],i) => {
    const numero = String(i+1), fila = 22-i*7;
    if (!vista) {
      cuadro.texto(-50,fila,numero);
      cuadro.texto(-14,fila,nombre);
      cuadro.texto(34,fila,valor);
      cuadro.linea([[-56,fila-2],[56,fila-2]],fino);
    }
    for (const [v,j,px,py] of [[planta,0,cx+x,y],[corte,1,a,h]]) {
      if (!visible(v)) continue;
      const destino = posiciones.get(parte)[j];
      if (parte === 'Peldaño' && j) destino[1] = Y(.3*(Math.ceil(H/.3)-1));
      if (parte === 'Tapa sanitaria' && !j) destino.splice(0,2,cx+u,u);
      const dx = destino[0]-px, dy = destino[1]-py;
      const distancia = Math.hypot(dx,dy);
      if (distancia > 3) v.linea([destino,[px+3*dx/distancia,py+3*dy/distancia]],fino);
      const puntos = circulo(3,(dx,dy) => [px+dx,py+dy]);
      v.linea(puntos,fino,undefined,'#FFFFFF');
      v.linea([...puntos,puntos[0]],fino);
      v.texto(px,py-.9,numero);
    }
  });
  const titulo = 'Cámara de purga de ' + r.tipo;
  return { distribucionPropia: true, titulo: titulo.toUpperCase(), subtitulo: r.etiqueta + ' · Niveles y dimensiones en m', escala, grupos: vistas,
    figura: P => vistas.map(v => render(v,P)).join(''),
    filas: [['Hormigón', f(r.hormigon,3)+' m³'],
      ['Hormigón pobre', f(r.hormigonPobre,3)+' m³'], ['Ancho interior', f(r.B)+' m'],
      ['Altura interior', f(H)+' m'], ['Muros', f(e.eMuro)+' m'], ['Losa', f(e.eLosa)+' m'],
      ['Cubierta', f(e.eTapa)+' m'], ['Eje sobre piso', f(z)+' m'], ['Válvula', mm(r.d)],
      ...(aire ? [] : [['Cota de salida', f(e.cotaSalida)+' m'], ['Vaciado', f(r.vaciado.tiempo/60)+' min']])],
    notas: ['NB 689, 6.5.2, p. 49. ' + r.citas[r.tipo] + '.',
      aire ? 'Interponer cierre entre la aducción y la ventosa.' : 'Reducción a ras de solera. Descarga exterior acortada en las vistas. Respetar la longitud indicada.',
      'Mantener ventilación y acceso para herramientas. Accesorios esquemáticos. Diseño estructural no incluido.',
      'Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).'],
    cajetin: { proyecto: meta.proyecto || 'Sistema de agua potable', contenido: titulo, lamina: r.etiqueta,
      elaborado: meta.usuario, fecha: meta.fecha, ...datosRevision({ ...meta, hoja: 1, hojas: 1 }) } };
}
module.exports = { planoPurga };
