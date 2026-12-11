import React, { useMemo, useState } from 'react';
import * as Sharing from 'expo-sharing';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { DatosNumericos, Mensajes, Resultados, formato } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Boton, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { PanelDiseno } from '../../../../frava-canal/src/ui/panelEsquema';
import { BotonOptimizar } from '../../../../frava-canal/src/ui/optimizar';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { calcularRed } from '../../calc/red';
import { MATERIALES } from '../../calc/tuberias';
import { memoriaRedHtml } from '../../draw/memoriaRed';
import { CODIGO, TITULO, dxfRed, laminaRedHtml, vistaPlantaRed, vistaPresionesRed } from '../../draw/plantaRed';
import { redEpanetInp } from '../../draw/epanet';
import { valoresNumericos } from '../datosPoblacion';
import { variablesRed } from '../variablesDiseno';
import { conSugerencia } from './Tanque';
import TablaPuntos from '../TablaPuntos';
import { EXTRAS, leerTablaPuntos, aRed, georreferenciarDxfRed } from '../../calc/tablaPuntos';

const INICIAL = { filas: [], Pf: '', Qdis: '', conexiones: '', C: '', material: 'pvc' };
const ETIQUETAS = {
  Pf: ['Población de diseño', 'hab'],
  Qdis: ['Caudal de diseño', 'l/s', { ayuda: 'Mayor entre Qmáx.h y Qmáx.d + Qi. Se usa en el reparto por longitud.' }],
  conexiones: ['Conexiones'],
  C: ['Coeficiente de Hazen–Williams C'],
};

async function compartirInp(nombre, contenido) {
  const uri = escribirTexto(nombre, contenido);
  await Sharing.shareAsync(uri, { mimeType: 'text/plain', dialogTitle: 'Archivo EPANET (.inp)' });
}

export default function Red(props) {
  const { acento, poblacion, cabecera, ocupado, pedirDescarga } = props;
  const [manual, setManual] = useState(null);
  const [d, setD] = useState(INICIAL);
  const set = (campo) => (valor) => setD((previo) => ({ ...previo, [campo]: valor }));
  const tabla = useMemo(() => leerTablaPuntos(d.filas, { extras: EXTRAS.red }), [d.filas]);
  const red = useMemo(() => aRed(tabla), [tabla]);
  const entrada = useMemo(() => ({
    ...red, material: d.material, ...valoresNumericos(d, Object.keys(ETIQUETAS)), poblacion,
  }), [d, red, poblacion]);
  const automatico = useMemo(() => calcularRed(entrada), [entrada]);
  const base = useMemo(() => Object.fromEntries(automatico.tramos.map((t, i) =>
    [`diametro${i}`, String(t.D * 1000)])), [automatico]);
  const ajustes = manual?.entrada === d && manual?.poblacion === poblacion ? manual.diametros : base;
  const recalcular = (diametros) => calcularRed({
    ...entrada, automatico: false,
    diametrosPorTramo: Object.fromEntries(automatico.tramos.map((t, i) => [t.id, Number(diametros[`diametro${i}`]) / 1000])),
  });
  const r = ajustes === base ? automatico : recalcular(ajustes);
  const etiquetas = {
    ...ETIQUETAS,
    Pf: conSugerencia(ETIQUETAS.Pf, poblacion?.Pf),
    Qdis: conSugerencia(ETIQUETAS.Qdis, r.Qdis),
    C: conSugerencia(ETIQUETAS.C, MATERIALES[d.material].C),
  };
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.nudos.length > 0} vistas={[
      { id: 'planta', etiqueta: 'Planta', generar: () => vistaPlantaRed(r) },
      { id: 'presiones', etiqueta: 'Presiones', generar: () => vistaPresionesRed(r) },
    ]}>
      <Titulo n="01">Tabla de puntos</Titulo>
      <TablaPuntos {...props} tipo="red" filas={d.filas} onChange={set('filas')} tabla={tabla}
        errores={red.errores} />
      <Titulo n="02">Datos de diseño</Titulo>
      <Opciones opciones={Object.entries(MATERIALES).map(([id, m]) => [id, m.nombre])} valor={d.material}
        onChange={set('material')} acento={acento} />
      <DatosNumericos campos={Object.keys(ETIQUETAS)} etiquetas={etiquetas} d={d} set={set} />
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
      <BotonesMemoria {...props} accion="memoria-red" titulo={`Memoria · ${TITULO}`}
        deshabilitado={!r.nudos.length} generar={(meta) => memoriaRedHtml(r, meta)} />
      <BotonesPlano {...props} accion="red" titulo={TITULO} deshabilitado={!r.nudos.length}
        generarHtml={(meta) => laminaRedHtml(r, meta)} generarDxf={(meta) => georreferenciarDxfRed(dxfRed(r, meta), r.nudos)}
        nombreDxf={() => nombreDxf('red', CODIGO, new Date())} />
      <Boton texto="Archivo EPANET (.inp)" acento={acento} deshabilitado={!r.nudos.length || ocupado}
        onPress={() => pedirDescarga((meta) => compartirInp(
          nombreDxf('red', CODIGO, new Date()).replace(/\.dxf$/i, '.inp'), redEpanetInp(r, meta)), 'epanet-red')} />
    </PanelDiseno>
  );
}
