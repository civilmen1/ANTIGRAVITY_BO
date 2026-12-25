import React, { useState } from 'react';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { PanelDiseno } from '../../../../frava-canal/src/ui/panelEsquema';
import { BotonOptimizar } from '../../../../frava-canal/src/ui/optimizar';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { INICIAL_SUMIDERO, calcularSumidero, tipoSumidero } from '../../calc/sumideros';
import { ROTULO } from '../../calc/pluvial';
import { PROYECTO_PLUVIAL, CODIGO_SUMIDERO, seccionCuneta, vista3dSumidero, plantaEspaciamiento,
  laminaSumideroHtml, dxfSumidero } from '../../draw/esquemasPluvial';
import { TITULO_SUMIDERO, memoriaSumideroHtml } from '../../draw/memoriaPluvial';
import { formatoBO as fmt } from '../../draw/perfilAduccion';
import { valoresNumericos } from '../datosPoblacion';
import { variablesSumidero } from '../variablesDiseno';

const INICIAL = {
  ...Object.fromEntries(Object.entries(INICIAL_SUMIDERO).map(([campo, valor]) => [campo, String(valor)])),
  ubicacion: 'pendiente', tipoBajo: 'ventana', barras: 'longitudinal',
};
const ETIQUETAS = {
  I: ['Pendiente longitudinal de aproximación', 'm/m'], transversal: ['Pendiente transversal', 'm/m'],
  n: ['Rugosidad de Manning'], y: ['Tirante en el cordón', 'm'], F: ['Factor F de reducción (Figura 6)'],
  i: ['Intensidad de lluvia', 'mm/h'], C: ['Coeficiente de escorrentía'], calle: ['Ancho total de la calle', 'm'],
  anchoTributario: ['Ancho tributario a la cuneta', 'm'], ventana: ['Ancho de la ventana en sentido del flujo', 'm'],
  alturaVentana: ['Altura libre de ventana', 'm'], depresion: ['Depresión de la cuneta', 'm'],
  rebaje: ['Ancho del rebaje', 'm'], longitudReja: ['Longitud de la reja', 'm'], anchoReja: ['Ancho de la reja', 'm'],
  areaLibre: ['Área libre de reja', 'm²'], separacionBarras: ['Separación libre de barras', 'm'],
  muro: ['Altura de muros', 'm'], D: ['Diámetro de conexión', 'm'], Sconexion: ['Pendiente de conexión', 'm/m'],
  Lconexion: ['Longitud de conexión', 'm'],
};
const metaPluvial = (meta) => ({ ...meta,
  proyecto: !meta.proyecto || meta.proyecto === 'Sistema de agua potable' ? PROYECTO_PLUVIAL : meta.proyecto,
});
const calcular = (d) => calcularSumidero({ ...valoresNumericos(d, Object.keys(ETIQUETAS)),
  puntoBajo: d.ubicacion === 'bajo', tipoBajo: d.tipoBajo, transversalBarras: d.barras === 'transversal',
});

export default function Sumidero(props) {
  const { acento, cabecera } = props;
  const [d, setD] = useState(INICIAL);
  const set = (campo) => (valor) => setD((previo) => ({ ...previo, [campo]: valor }));
  const r = calcular(d);
  const tipo = d.ubicacion === 'bajo' ? d.tipoBajo : tipoSumidero(r.entrada.I);
  return (
    <PanelDiseno avisoInicial="Completa los datos de la cuneta y la lluvia para ver el sumidero."
      acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      { id: 'seccion', etiqueta: 'Sección de cuneta', generar: () => seccionCuneta(r) },
      { id: '3d', etiqueta: '3D sumidero', generar: (opciones) => vista3dSumidero(r, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => plantaEspaciamiento(r) },
    ]} datos={<>
      <Mensajes mensajes={[ROTULO]} />
      <Titulo>Cuneta y lluvia</Titulo>
      <DatosNumericos campos={['I', 'transversal', 'n', 'y', 'F', 'i', 'C', 'calle', 'anchoTributario']}
        etiquetas={ETIQUETAS} d={d} set={set} />
      <Titulo>Sumidero</Titulo>
      <Opciones opciones={[['pendiente', 'En pendiente'], ['bajo', 'Punto bajo']]}
        valor={d.ubicacion} onChange={set('ubicacion')} acento={acento} />
      {d.ubicacion === 'bajo' && <Opciones opciones={[['ventana', 'Ventana'], ['combinado', 'Combinado'], ['reja', 'Reja']]}
        valor={d.tipoBajo} onChange={set('tipoBajo')} acento={acento} />}
      <Mensajes mensajes={[`Tipo adoptado · ${tipo}`]} />
      {tipo !== 'reja' && <DatosNumericos campos={['ventana', 'alturaVentana', 'depresion', 'rebaje']}
        etiquetas={ETIQUETAS} d={d} set={set} />}
      {tipo !== 'ventana' && <>
        <DatosNumericos campos={['longitudReja', 'anchoReja', 'areaLibre', 'separacionBarras']}
          etiquetas={ETIQUETAS} d={d} set={set} />
        <Opciones opciones={[['longitudinal', 'Barras longitudinales'], ['transversal', 'Barras transversales']]}
          valor={d.barras} onChange={set('barras')} acento={acento} />
      </>}
      <Titulo>Altura y conexión</Titulo>
      <DatosNumericos campos={['muro', 'D', 'Sconexion', 'Lconexion']} etiquetas={ETIQUETAS} d={d} set={set} />
    </>}>
      <Mensajes mensajes={r.errores} error />
      <Mensajes mensajes={r.avisos} />
      {r.ok && <Resultados valores={[
        ['Caudal teórico de cuneta', fmt(r.Qo * 1000), 'l/s'],
        ['Caudal admisible de cuneta', fmt(r.Qadm * 1000), 'l/s'],
        ['Velocidad en la cuneta', fmt(r.v), 'm/s'],
        ['Capacidad admisible del sumidero', fmt(r.captacion * 1000), 'l/s'],
        ['Espaciamiento adoptado', fmt(r.espaciamiento), 'm'],
      ]} />}
      {tipo !== 'reja' && <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcular}
        resultadoActual={r} variables={variablesSumidero(tipo)} etiquetas={ETIQUETAS} />}
      <BotonesMemoria {...props} accion="memoria-sumidero" titulo={TITULO_SUMIDERO} deshabilitado={!r.ok}
        generar={(meta) => memoriaSumideroHtml(r, metaPluvial(meta))} />
      <BotonesPlano {...props} accion="plano-sumidero" titulo="Lámina sumidero" deshabilitado={!r.ok}
        generarHtml={(meta) => laminaSumideroHtml(r, metaPluvial(meta))}
        generarDxf={(meta) => dxfSumidero(r, metaPluvial(meta))}
        nombreDxf={() => nombreDxf('sumidero', CODIGO_SUMIDERO, new Date())} />
    </PanelDiseno>
  );
}
