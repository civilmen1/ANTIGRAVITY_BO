import React from 'react';
import { Texto, Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { memoriaUnaDireccionHtml, resumenUnaDireccion } from '../../draw/memoriaUnaDireccion';
import { campos, opciones } from '../datos';
import { BotonCostos } from '../PanelLosa';
import CalculoLosa from './CalculoLosa';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { Mensajes } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { armadoSinVigas } from '../../draw/planoSinVigas';
import { armadoTramo, errorTramo, acerosLosaCsv } from '../../draw/acerosLosa';
import { materialesViguetaCsv } from '../../draw/planoVigueta';
import { planoLosaHtml, planoLosaDxf } from '../../draw/planosLosa';

export function PlanoTramo({ tipo, calculo, ancho, setAncho, extensionSuperior, setExtension, metros, ...props }) {
  const vigueta = tipo === 'vigueta';
  const planilla = vigueta ? 'materiales' : 'aceros';
  const nervada = tipo === 'nervada';
  const sinVigas = tipo === 'sinVigas';
  const error = sinVigas ? (!calculo.ok || !calculo.resultado.cumpleFlexion || !calculo.resultado.cumpleTransferencia
    ? 'Revise el armado de las franjas y la transferencia antes de exportar.' : null)
    : errorTramo(calculo, metros.ancho, metros.extensionSuperior);
  const modelo = !error && (sinVigas ? armadoSinVigas(calculo) : armadoTramo(calculo, metros.ancho, metros.extensionSuperior));
  const descargar = () => {
    const nombre = tipo + '-' + planilla + '.csv';
    const uri = escribirTexto(nombre, vigueta ? materialesViguetaCsv(modelo) : acerosLosaCsv(modelo));
    return compartir(uri, { nombre, mimeType: 'text/csv', titulo: 'Planilla de ' + planilla });
  };
  return <>
    <Titulo>Datos para la lámina</Titulo>
    {!sinVigas && <Campo etiqueta="Ancho perpendicular a la luz · dato del calculista" unidad="m" valor={ancho} onChange={setAncho} />}
    {!sinVigas && !vigueta && <Campo etiqueta="Extensión superior · dato del calculista" unidad="m" valor={extensionSuperior} onChange={setExtension}
      ayuda="Desde la cara del apoyo. En voladizo, indique el anclaje en el tramo vecino. En tramo simple no se utiliza." />}
    {calculo.ok && error && <Mensajes mensajes={[error]} error />}
    <BotonesPlano {...props} accion={tipo} titulo={sinVigas ? 'Losa sin vigas' : vigueta ? 'Losa con vigueta pretensada' : nervada ? 'Losa nervada' : 'Losa en una dirección'} deshabilitado={!modelo}
      generarHtml={meta => planoLosaHtml(modelo, meta)} generarDxf={meta => planoLosaDxf(modelo, meta)}
      nombreDxf={() => nombreDxf(tipo, 'LO-01', new Date())} />
    <Boton texto={'Planilla de ' + planilla + ' (CSV)'} acento={props.acento} deshabilitado={props.ocupado || !modelo}
      onPress={() => props.pedirDescarga(descargar, planilla + '-' + tipo)} />
    <BotonCostos tipo={tipo} caso={calculo} ancho={metros.ancho} extension={metros.extensionSuperior}
      modelo={modelo} comparar={props.comparar} />
    <Texto>{sinVigas && modelo?.refuerzo?.length ? 'Juego completo de las cuatro columnas. Se incluyen los ganchos de estribos y barras de borde. No duplique piezas compartidas con paneles vecinos.' : sinVigas ? 'Un panel con sus dos apoyos por dirección. No duplique las barras compartidas con el panel vecino. Longitudes sin ganchos, empalmes ni anclajes.' : vigueta ? 'La planilla incluye viguetas, complementos y hormigón.' : nervada ? 'La planilla solo incluye las barras inferiores de los nervios.'
      : 'La planilla incluye el anclaje indicado en voladizo. No incluye empalmes ni ganchos.'}</Texto>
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
