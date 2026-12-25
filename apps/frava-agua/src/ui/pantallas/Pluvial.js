import React, { useMemo, useState } from 'react';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { PanelDiseno } from '../../../../frava-canal/src/ui/panelEsquema';
import { BotonOptimizar } from '../../../../frava-canal/src/ui/optimizar';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { ROTULO, NOTA_CLIMA, CLIMA, IDF, SUPERFICIES, RETORNOS, KERBY, SCS, MATERIALES, DIAMETROS,
  calcularPluvial } from '../../calc/pluvial';
import { caminoColector, dxfColector, laminaColectorHtml, particionarColector } from '../../draw/laminaColector';
import { PROYECTO_PLUVIAL, vistaPlantaPluvial, vistaPerfilPluvial, curvaIdfSvg } from '../../draw/esquemasPluvial';
import { entradaMemoria, tablaTrazabilidad } from '../../draw/documentoAgua';
import { TITULO_PLUVIAL, memoriaPluvialHtml, CITAS as CITAS_MEMORIA } from '../../draw/memoriaPluvial';
import { formatoBO as fmt } from '../../draw/perfilAduccion';
import { valoresNumericos } from '../datosPoblacion';
import { variablesPluvial } from '../variablesDiseno';
import Exportaciones from '../Exportaciones';
import TablaPuntos, { cambiarCelda } from '../TablaPuntos';
import { BASE, EXTRAS, leerTablaPuntos, aPluvial } from '../../calc/tablaPuntos';

const INICIAL = {
  filas: [], estacion: 'paz-baja', f: '5', factorClimatico: '1', clima: '', referenciaClima: '',
  c: '', m: '', nIDF: '', n: '0.013', yDmax: '0.85', metodo: 'FAA', L: '30', S: '0.02', mKerby: '0.1', aSCS: '2',
  urbano: 'no', zona: 'residencial', area_ha: '', tablaC: SUPERFICIES[0].fuente, superficie: '', C: '0.60', justificacion150: '',
};
const ETIQUETAS = {
  yDmax: ['Tirante relativo máximo (0,50–0,90)'],
  f: ['Período de retorno', 'años'], factorClimatico: ['Factor de mayoración de la intensidad por cambio climático'],
  c: ['Coeficiente c'], m: ['Exponente m'], nIDF: ['Exponente n'],
  L: ['Longitud de escurrimiento superficial', 'm'], S: ['Pendiente de escurrimiento superficial', 'm/m'],
  area_ha: ['Área directa por defecto', 'ha'], C: ['C por defecto'],
};
const codigo = (hoja) => `DP-${String(hoja).padStart(2, '0')}`;
const metaPluvial = (meta) => ({ ...meta,
  proyecto: !meta.proyecto || meta.proyecto === 'Sistema de agua potable' ? PROYECTO_PLUVIAL : meta.proyecto,
  titulo: 'PERFIL LONGITUDINAL DEL COLECTOR PLUVIAL', rotulo: ROTULO, codigo,
  fuente: 'NB 688:2007, 4.4–4.6 y Reglamento de Drenaje 2010, 4.4–4.5.',
});
const numericas = [...Object.keys(ETIQUETAS), 'n', 'mKerby', 'aSCS'];
const campoDiametro = (id) => `diametro-${id}`;

function memoriaConTirante(r, meta, entrada) {
  const html = memoriaPluvialHtml(r, metaPluvial(meta), entrada);
  const filas = tablaTrazabilidad(r.coeficientes.map(({ nombre, valor, fuente, estado }) => ({
    dato: nombre, valor: fmt(valor, 2), fuente, estado,
  }))).match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1];
  return html.replace(/(Trazabilidad de datos y criterios<\/h2>[\s\S]*?)(<\/tbody>)/,
    (_, tabla, cierre) => tabla + filas + cierre);
}

function entradaCalculo(d, red) {
  const v = valoresNumericos(d, numericas);
  return { ...red, f: v.f ?? NaN, C: v.C, area_ha: v.area_ha, n: v.n, yDmax: v.yDmax, estacion: d.estacion,
    ecuacion: { c: v.c, m: v.m, n: v.nIDF }, factorClimatico: v.factorClimatico ?? NaN,
    clima: d.clima, referenciaClima: d.referenciaClima, zona: d.zona, justificacion150: d.justificacion150,
    superficie: SUPERFICIES.find(({ id }) => id === d.superficie),
    escurrimiento: { metodo: d.metodo, L: v.L, S: v.S, m: v.mKerby, a: v.aSCS, urbano: d.urbano === 'si' },
    diametrosPorTramo: Object.fromEntries(red.tramos.filter((t) => d[campoDiametro(t.id)])
      .map((t) => [t.id, Number(d[campoDiametro(t.id)])])),
  };
}

export default function Pluvial(props) {
  const { acento, cabecera } = props;
  const [d, setD] = useState(INICIAL);
  const [hoja, setHoja] = useState(1);
  const [inicio, setInicio] = useState('');
  const set = (campo) => (valor) => setD((previo) => ({ ...previo, [campo]: valor }));
  const tabla = useMemo(() => leerTablaPuntos(d.filas, { extras: EXTRAS.pluvial }), [d.filas]);
  const red = useMemo(() => aPluvial(tabla), [tabla]);
  const datosDiseno = useMemo(() => ({ ...d, ...Object.fromEntries(red.tramos.map(({ id }) =>
    [campoDiametro(id), String(red.diametrosPorTramo[id] ?? '')])) }), [d, red]);
  const entrada = entradaCalculo(datosDiseno, red);
  const columnaDiametro = BASE.length + EXTRAS.pluvial.findIndex(([campo]) => campo === 'diametro');
  const filaOrigen = (id) => d.filas.findIndex((fila) => fila[0]?.trim() === id);
  const aplicarOptimizacion = (fn) => {
    const datos = fn(datosDiseno);
    const filas = red.tramos.reduce((actuales, { id, a }) => {
      const campo = campoDiametro(id);
      return datos[campo] === datosDiseno[campo] ? actuales
        : cambiarCelda(actuales, filaOrigen(a), columnaDiametro, datos[campo]);
    }, d.filas);
    setD({ ...d, C: datos.C, filas });
  };
  const calcular = (datos) => calcularPluvial(entradaCalculo(datos, red));
  const r = calcularPluvial(entrada);
  const datosMemoria = () => entradaMemoria('pluvial', d.filas, d, {
    ...Object.fromEntries(Object.entries(ETIQUETAS).map(([campo, [nombre, unidad]]) =>
      [campo, [nombre, unidad, INICIAL[campo] || undefined, {
        f: CITAS_MEMORIA.retorno, L: CITAS_MEMORIA.concentracion, S: CITAS_MEMORIA.concentracion,
        C: CITAS_MEMORIA.racional, yDmax: CITAS_MEMORIA.hidraulica,
        factorClimatico: NOTA_CLIMA,
      }[campo]]])),
    estacion: ['Estación IDF', '', INICIAL.estacion, CITAS_MEMORIA.idf],
    clima: ['Referencia climática', '', undefined, NOTA_CLIMA],
    referenciaClima: ['Referencia del factor propio'],
    tablaC: ['Fuente del coeficiente C', '', INICIAL.tablaC, CITAS_MEMORIA.racional],
    superficie: ['Superficie de escorrentía'],
    zona: ['Zona', '', INICIAL.zona, CITAS_MEMORIA.retorno],
    metodo: ['Método de tiempo de entrada', '', INICIAL.metodo, CITAS_MEMORIA.concentracion],
    ...(d.metodo === 'Kerby' && { mKerby: ['Coeficiente de Kerby', '', INICIAL.mKerby, CITAS_MEMORIA.concentracion] }),
    ...(d.metodo === 'SCS' && { aSCS: ['Coeficiente SCS', '', INICIAL.aSCS, CITAS_MEMORIA.concentracion] }),
    ...(d.metodo === 'Kirpich' && { urbano: ['Condición urbana', '', INICIAL.urbano, CITAS_MEMORIA.concentracion] }),
    n: ['Rugosidad de Manning', '', INICIAL.n, CITAS_MEMORIA.hidraulica],
    justificacion150: ['Justificación de Ø 150 mm en tramos iniciales'],
  }, INICIAL);
  const metaPerfil = { inicio };
  const hojas = r.ok ? particionarColector(r, metaPerfil) : [];
  const hojaActual = hojas.some((h) => h.numero === hoja) ? hoja : 1;
  const etiquetas = { ...ETIQUETAS, ...Object.fromEntries(red.tramos.map((t) => [campoDiametro(t.id), [`Ø ${t.id}`, 'mm']])) };
  const seleccionarClima = (clima) => {
    const opcion = CLIMA.find(([id]) => id === clima);
    setD((previo) => ({ ...previo, clima, factorClimatico: String(opcion?.[1] ?? 1) }));
  };
  const seleccionarSuperficie = (superficie) => {
    const rango = SUPERFICIES.find(({ id }) => id === superficie);
    setD((previo) => ({ ...previo, superficie, C: rango ? ((rango.min + rango.max) / 2).toFixed(2) : previo.C }));
  };
  const curva = IDF.find(({ id }) => id === d.estacion);
  return (
    <PanelDiseno avisoInicial="Completa la lluvia de diseño y los puntos de la red para ver el esquema."
      acento={acento} cabecera={cabecera} valido={r.ok || Number(d.f) > 0} vistas={[
      { id: 'idf', etiqueta: 'Curva IDF', generar: () => curvaIdfSvg(entrada) },
      { id: 'planta', etiqueta: 'Planta', generar: () => r.ok ? vistaPlantaPluvial(r) : '' },
      { id: 'perfil', etiqueta: 'Perfil', generar: () => r.ok
        ? vistaPerfilPluvial({ ...r, tramos: caminoColector(r, inicio) }) : '' },
    ]} datos={<>
      <Mensajes mensajes={[ROTULO]} />
      <Titulo>Intensidad y período de retorno</Titulo>
      <Opciones opciones={[...IDF.map(({ id, nombre }) => [id, nombre]), ['propia', 'Ecuación propia']]}
        valor={d.estacion} onChange={set('estacion')} acento={acento} />
      {curva?.rango && <Mensajes mensajes={[curva.rango]} />}
      <DatosNumericos campos={['f', ...(d.estacion === 'propia' ? ['c', 'm', 'nIDF'] : [])]}
        etiquetas={etiquetas} d={d} set={set} />
      <Mensajes mensajes={RETORNOS.map(([nombre, min, aceptable, recomendado]) =>
        `${nombre} · mínimo ${min}, aceptable ${aceptable}, recomendado ${recomendado} años`)} />
      <Titulo>Ajuste climático</Titulo>
      <Mensajes mensajes={[NOTA_CLIMA]} />
      <Opciones opciones={[['', 'Sin ajuste / factor propio'], ...CLIMA.map(([id, f, cita]) =>
        [id, `${fmt(f)} · ${cita} · referencia internacional (fragmento)`])]}
        valor={d.clima} onChange={seleccionarClima} acento={acento} />
      <DatosNumericos campos={['factorClimatico']} etiquetas={etiquetas} d={d}
        set={() => (factorClimatico) => setD((previo) => ({ ...previo, factorClimatico, clima: '' }))} />
      {!d.clima && entrada.factorClimatico !== 1 && <Campo etiqueta="Referencia del factor propio"
        valor={d.referenciaClima} onChange={set('referenciaClima')} teclado="default" />}
      <Titulo>Escorrentía tributaria</Titulo>
      <Opciones opciones={[...new Set(SUPERFICIES.map(({ fuente }) => fuente))].map((fuente) => [fuente, fuente])}
        valor={d.tablaC} onChange={(tablaC) => setD((previo) => ({ ...previo, tablaC, superficie: '' }))} acento={acento} />
      <Opciones opciones={[['', 'Coeficiente propio'], ...SUPERFICIES.filter(({ fuente }) => fuente === d.tablaC)
        .map(({ id, nombre, min, max }) => [id, `${nombre} · ${fmt(min)}–${fmt(max)}`])]}
        valor={d.superficie} onChange={seleccionarSuperficie} acento={acento} />
      {d.tablaC !== SUPERFICIES[0].fuente && <Mensajes mensajes={[
        'Hormigón · NB 688 Tabla 4.5: 0,40–0,50 (valor impreso) · Reglamento de Drenaje Tabla 3.10: 0,80–0,95.',
      ]} />}
      <DatosNumericos campos={['area_ha', 'C']} etiquetas={etiquetas} d={d} set={set} />
      <Opciones opciones={[['residencial', 'Zona residencial'], ['comercial', 'Zona comercial o industrial']]}
        valor={d.zona} onChange={set('zona')} acento={acento} />
      <Titulo>Tiempo de entrada</Titulo>
      <Opciones opciones={['FAA', 'Kerby', 'SCS', 'Kirpich'].map((id) => [id, id])}
        valor={d.metodo} onChange={set('metodo')} acento={acento} />
      <DatosNumericos campos={['L', 'S']} etiquetas={etiquetas} d={d} set={set} />
      {d.metodo === 'Kerby' && <Opciones opciones={KERBY.map(([nombre, m]) => [String(m), `${nombre} · ${fmt(m)}`])}
        valor={d.mKerby} onChange={set('mKerby')} acento={acento} />}
      {d.metodo === 'SCS' && <Opciones opciones={SCS.map(([nombre, a]) => [String(a), `${nombre} · ${fmt(a)}`])}
        valor={d.aSCS} onChange={set('aSCS')} acento={acento} />}
      {d.metodo === 'Kirpich' && <Opciones opciones={[['no', 'Rural'], ['si', 'Urbano · reducción 40 %']]}
        valor={d.urbano} onChange={set('urbano')} acento={acento} />}
      <Titulo>Red de colectores</Titulo>
      <DatosNumericos campos={['yDmax']} etiquetas={etiquetas} d={d} set={set} />
      <TablaPuntos {...props} tipo="pluvial" filas={d.filas} onChange={set('filas')} tabla={tabla}
        errores={red.errores} avisos={red.avisos} />
      <Opciones opciones={MATERIALES.map(([material, n]) => [String(n), `${material} · n ${fmt(n, 3)}`])}
        valor={d.n} onChange={set('n')} acento={acento} />
      <Campo etiqueta="Justificación de Ø 150 mm en tramos iniciales" valor={d.justificacion150}
        onChange={set('justificacion150')} teclado="default" />
      {red.tramos.map((t) => <React.Fragment key={t.id}>
        <Titulo>{`Diámetro · ${t.id}`}</Titulo>
        <Opciones opciones={[['', 'Automático'], ...DIAMETROS.map((mm) => [String(mm), `${mm} mm`])]}
          valor={datosDiseno[campoDiametro(t.id)]}
          onChange={(valor) => set('filas')(cambiarCelda(d.filas, filaOrigen(t.a), columnaDiametro, valor))} acento={acento} />
      </React.Fragment>)}
    </>}>
      <Mensajes mensajes={r.errores.filter((error) => !red.errores.includes(error))} error />
      <Mensajes mensajes={r.avisos} />
      {r.ok && r.tramos.map((t) => <React.Fragment key={t.id}>
        <Titulo>{t.id}</Titulo>
        <Resultados valores={[
          ['Área tributaria', fmt(t.A, 3), 'ha'], ['Tiempo de concentración', fmt(t.tc), 'min'],
          ['Intensidad', fmt(t.i), 'mm/h'], ['Caudal de diseño', fmt(t.Q), 'l/s'],
          ['Diámetro', fmt(t.D * 1000, 0), 'mm'], ['Velocidad', fmt(t.v), 'm/s'], ['Tensión tractiva', fmt(t.tau), 'Pa'],
        ]} />
      </React.Fragment>)}
      {!!red.tramos.length && <BotonOptimizar acento={acento} d={datosDiseno} setD={aplicarOptimizacion} calcular={calcular}
        resultadoActual={r} variables={variablesPluvial(red.tramos, entrada.superficie, DIAMETROS)} etiquetas={etiquetas} />}
      <BotonesMemoria {...props} accion="memoria-pluvial" titulo={TITULO_PLUVIAL} deshabilitado={!r.ok}
        generar={(meta) => memoriaConTirante(r, meta, datosMemoria())} />
      {r.ok && <>
        <Titulo>Cámara de inicio del perfil</Titulo>
        <Opciones opciones={[['', 'Colector más largo'], ...r.tramos.map((t) => [t.a, t.a])]}
          valor={inicio} onChange={(id) => { setInicio(id); setHoja(1); }} acento={acento} />
      </>}
      {hojas.length > 1 && <Opciones opciones={hojas.map(({ numero }) => [numero, codigo(numero)])}
        valor={hojaActual} onChange={setHoja} acento={acento} />}
      <BotonesPlano {...props} accion="colector-pluvial" titulo="Perfil longitudinal pluvial" deshabilitado={!r.ok}
        generarHtml={(meta) => laminaColectorHtml(r, { ...metaPluvial(meta), ...metaPerfil }).html}
        generarDxf={(meta) => dxfColector(r, { ...metaPluvial(meta), ...metaPerfil }, hojaActual)}
        nombreDxf={() => nombreDxf('pluvial', codigo(hojaActual), new Date())} />
      <Exportaciones {...props} tipo="pluvial" r={r} tabla={tabla} />
    </PanelDiseno>
  );
}
