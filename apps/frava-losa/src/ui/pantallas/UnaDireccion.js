import React, { useState } from 'react';
import { Text } from 'react-native';
import { Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { memoriaUnaDireccionHtml, resumenUnaDireccion } from '../../draw/memoriaUnaDireccion';
import { campos, opciones } from '../datos';
import CalculoLosa from './CalculoLosa';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { Mensajes } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { valoresNumericos } from '../../../../frava-agua/src/ui/datosPoblacion';
import { armadoTramo, errorTramo, acerosLosaCsv } from '../../draw/acerosLosa';
import { materialesViguetaCsv } from '../../draw/planoVigueta';
import { planoLosaHtml, planoLosaDxf } from '../../draw/planosLosa';

export function PlanoTramo({ tipo, calculo, ...props }) {
  const vigueta = tipo === 'vigueta';
  const planilla = vigueta ? 'materiales' : 'aceros';
  const nervada = tipo === 'nervada';
  const [ancho, setAncho] = useState(nervada ? '4.8' : '5');
  const [extensionSuperior, setExtension] = useState('1');
  const metros = valoresNumericos({ ancho, extensionSuperior }, ['ancho', 'extensionSuperior']);
  const error = errorTramo(calculo, metros.ancho, metros.extensionSuperior);
  const modelo = !error && armadoTramo(calculo, metros.ancho, metros.extensionSuperior);
  const descargar = () => {
    const nombre = tipo + '-' + planilla + '.csv';
    const uri = escribirTexto(nombre, vigueta ? materialesViguetaCsv(modelo) : acerosLosaCsv(modelo));
    return compartir(uri, { nombre, mimeType: 'text/csv', titulo: 'Planilla de ' + planilla });
  };
  return <>
    <Titulo>Datos para la lámina</Titulo>
    <Campo etiqueta="Ancho perpendicular a la luz · dato del calculista" unidad="m" valor={ancho} onChange={setAncho} />
    {!vigueta && <Campo etiqueta="Extensión superior · dato del calculista" unidad="m" valor={extensionSuperior} onChange={setExtension}
      ayuda="Desde la cara del apoyo. En voladizo, indique el anclaje en el tramo vecino. En tramo simple no se utiliza." />}
    {calculo.ok && error && <Mensajes mensajes={[error]} error />}
    <BotonesPlano {...props} accion={tipo} titulo={vigueta ? 'Losa con vigueta pretensada' : nervada ? 'Losa nervada' : 'Losa en una dirección'} deshabilitado={!modelo}
      generarHtml={meta => planoLosaHtml(modelo, meta)} generarDxf={meta => planoLosaDxf(modelo, meta)}
      nombreDxf={() => nombreDxf(tipo, 'LO-01', new Date())} />
    <Boton texto={'Planilla de ' + planilla + ' (CSV)'} acento={props.acento} deshabilitado={props.ocupado || !modelo}
      onPress={() => props.pedirDescarga(descargar, planilla + '-' + tipo)} />
    <Text>{vigueta ? 'La planilla incluye viguetas, complementos y hormigón.' : nervada ? 'La planilla solo incluye las barras inferiores de los nervios.'
      : 'La planilla incluye el anclaje indicado en voladizo. No incluye empalmes ni ganchos.'}</Text>
  </>;
}

export function CamposTramo({ d, inputs, set, acento, nervada = false }) {
  const selector = clave => <>
    <Titulo>{campos[clave][0]}</Titulo>
    <Opciones opciones={Object.entries(opciones[clave])} valor={d[clave]} onChange={set(clave)} acento={acento} />
  </>;
  return <>
    {selector('tramo')}
    {['extremo', 'interior'].includes(d.tramo) && inputs('vanos')}
    {d.tramo === 'extremo' && selector('apoyoExterior')}
    {inputs('ln', 'h')}
    {nervada && <>
      {inputs('hf', 'bw', 's')}
      {selector('aligeramiento')}
      {inputs('pesoAligeramiento')}
    </>}
    <Titulo>Cargas</Titulo>
    {inputs('cargaMuerta', 'cargaViva', 'pesoHormigon', 'factorMuerta', 'factorViva')}
    <Titulo>Materiales y armado</Titulo>
    {inputs('fc', 'fy', 'recubrimiento', 'diametro')}
  </>;
}

export default function UnaDireccion(props) {
  return <CalculoLosa {...props} tipo="unaDireccion" PlanoTramo={PlanoTramo} memoria={memoriaUnaDireccionHtml} resumen={resumenUnaDireccion}>
    {formulario => <CamposTramo {...formulario} acento={props.acento} />}
  </CalculoLosa>;
}
