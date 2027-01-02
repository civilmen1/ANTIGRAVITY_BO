import LlevarCostos from '../LlevarCostos';
import { vistasAgua } from '../../draw/vistasAgua';
import { VACIOS } from '../ejemplos';
import { useEjemplo } from '../useEjemplo';
import React, { useMemo, useState } from 'react';
import { DatosNumericos, Mensajes, Resultados, formato } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { PanelDiseno } from '../../../../frava-canal/src/ui/panelEsquema';
import { BotonOptimizar } from '../../../../frava-canal/src/ui/optimizar';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { calcularRed } from '../../calc/red';
import { MATERIALES } from '../../calc/tuberias';
import { memoriaRedHtml } from '../../draw/memoriaRed';
import { entradaMemoria } from '../../draw/documentoAgua';
import { CODIGO, TITULO, dxfRed, laminaRedHtml, vistaPresionesRed } from '../../draw/plantaRed';
import { valoresNumericos } from '../datosPoblacion';
import { variablesRed } from '../variablesDiseno';
import { conSugerencia } from './Tanque';
import TablaPuntos from '../TablaPuntos';
import Exportaciones from '../Exportaciones';
import { EXTRAS, leerTablaPuntos, aRed } from '../../calc/tablaPuntos';

const INICIAL = VACIOS.red;
const ETIQUETAS = {
  Pf: ['Población de diseño', 'hab'],
  Qdis: ['Caudal de diseño', 'l/s', { ayuda: 'Mayor entre Qmáx.h y Qmáx.d + Qi. Se usa en el reparto por longitud.' }],
  conexiones: ['Conexiones'],
  C: ['Coeficiente de Hazen–Williams C'],
};

export default function Red(props) {
  const { acento, poblacion, cabecera } = props;
  const [manual, setManual] = useState(null);
  const { d, set, controlEjemplo } = useEjemplo('red', INICIAL, props.poblacion);
  const tabla = useMemo(() => leerTablaPuntos(d.filas, { extras: EXTRAS.red }), [d.filas]);
  const red = useMemo(() => aRed(tabla), [tabla]);
  const entrada = useMemo(() => ({
    ...red, material: d.material, ...valoresNumericos(d, Object.keys(ETIQUETAS)), poblacion,
  }), [d, red, poblacion]);
  const automatico = useMemo(() => calcularRed(entrada), [entrada]);
  const base = useMemo(() => Object.fromEntries(automatico.tramos.map((t, i) =>
    [`diametro${i}`, String(t.D * 1000)])), [automatico]);
  const ajustes = manual?.entrada === d && manual?.poblacion === poblacion ? manual.diametros : base;
  const entradaManual = (diametros) => ({
    ...entrada, automatico: false,
    diametrosPorTramo: Object.fromEntries(automatico.tramos.map((t, i) => [t.id, Number(diametros[`diametro${i}`]) / 1000])),
  });
  const recalcular = diametros => calcularRed(entradaManual(diametros));
  const datosRed = ajustes === base ? entrada : entradaManual(ajustes);
  const r = ajustes === base ? automatico : calcularRed(datosRed);
  const datosMemoria = () => entradaMemoria('red', d.filas, { ...d, ...ajustes }, {
    Pf: [...ETIQUETAS.Pf, r.Pf, r.citas.diametro],
    Qdis: [ETIQUETAS.Qdis[0], ETIQUETAS.Qdis[1], r.Qdis, r.citas.demanda],
    conexiones: [ETIQUETAS.conexiones[0]],
    C: [ETIQUETAS.C[0], '', MATERIALES[d.material].C, r.citas.mallas],
    material: ['Material general', '', INICIAL.material, r.citas.diametro],
    ...(ajustes !== base && Object.fromEntries(r.tramos.map((t, i) => [`diametro${i}`, [`Ø ${t.id}`, 'mm']]))),
  }, INICIAL);
  const etiquetas = {
    ...ETIQUETAS,
    Pf: conSugerencia(ETIQUETAS.Pf, poblacion?.Pf),
    Qdis: conSugerencia(ETIQUETAS.Qdis, r.Qdis),
    C: conSugerencia(ETIQUETAS.C, MATERIALES[d.material].C),
  };
  return (
    <PanelDiseno avisoInicial="Añade los puntos de la red para ver el esquema."
      acento={acento} cabecera={cabecera} valido={r.nudos.length > 0} vistas={vistasAgua('red', r, {}, [
      { id: 'presiones', etiqueta: 'Por nudo', generar: () => vistaPresionesRed(r) },
    ])} datos={<>
      {controlEjemplo}
      <Titulo n="01">Tabla de puntos</Titulo>
      <TablaPuntos {...props} tipo="red" filas={d.filas} onChange={set('filas')} tabla={tabla}
        errores={red.errores} />
      <Titulo n="02">Datos de diseño</Titulo>
      <Opciones opciones={Object.entries(MATERIALES).map(([id, m]) => [id, m.nombre])} valor={d.material}
        onChange={set('material')} acento={acento} />
      <DatosNumericos campos={Object.keys(ETIQUETAS)} etiquetas={etiquetas} d={d} set={set} />
    </>}>
      {r.nudos.length > 0 && <Resultados valores={[
        ['Tipo de red', r.tipo], ['Mallas', r.cierres.length], ['Iteraciones', r.iteraciones],
        ['Demanda total', formato(r.Qdemanda), 'l/s'],
        ...r.nudos.filter((n) => !n.reservorio).map((n) => [`Presión · ${n.id}`, formato(n.presion), 'm.c.a.']),
      ]} />}
      <Mensajes mensajes={r.errores.filter((error) => !red.errores.includes(error))} error />
      <Mensajes mensajes={[...r.avisos, ...r.notas]} />
      {!!r.tramos.length && <BotonOptimizar acento={acento} d={ajustes} calcular={recalcular} resultadoActual={r}
        setD={(actualizar) => setManual({ entrada: d, poblacion, diametros: actualizar(ajustes) })}
        variables={variablesRed(r.tramos)} etiquetas={Object.fromEntries(r.tramos.map((t, i) =>
          [`diametro${i}`, [`Ø ${t.id} (mm)`]]))} />}
      <LlevarCostos tipo="red" datos={datosRed} r={r} comparar={props.comparar} />
      <BotonesMemoria {...props} accion="memoria-red" titulo={`Memoria · ${TITULO}`}
        deshabilitado={!r.nudos.length} generar={(meta) => memoriaRedHtml(r, meta, datosMemoria())} />
      <BotonesPlano {...props} accion="red" titulo={TITULO} deshabilitado={!r.nudos.length}
        generarHtml={(meta) => laminaRedHtml(r, meta)} generarDxf={(meta) => dxfRed(r, meta)}
        nombreDxf={() => nombreDxf('red', CODIGO, new Date())} />
      <Exportaciones {...props} tipo="red" r={r} tabla={tabla} />
    </PanelDiseno>
  );
}
